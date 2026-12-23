import "server-only";
import { getSimgos } from "@/server/db/simgos.client";
import { SIMGOS_DB } from "@/server/db/simgos-databases";
import { labelBedLain } from "./indikator.constants";
import type { BedMaster, LegRanap } from "./indikator.types";

/** Akses SIMGOS (READ-ONLY, hanya SELECT) untuk indikator rawat inap. */

const PEND = SIMGOS_DB.PENDAFTARAN;
const MASTER = SIMGOS_DB.MASTER;
const LAY = SIMGOS_DB.LAYANAN;
const INFO = SIMGOS_DB.INFORMASI;

type Num = bigint | number | null;
const angka = (n: Num) => (n == null ? null : Number(n));

/**
 * Kunjungan rawat inap yang beririsan dengan [dari, sampaiBesok), satu baris per ruang.
 *
 * Beda yang disengaja terhadap SP `LaporanRL12`/`LaporanRL31Revisi`:
 *  - pendaftaran berstatus 2 (tagihan final) ikut; SP hanya mengambil status 1 sehingga
 *    pasien yang tagihannya sudah final hilang dari pasien masuk/keluar;
 *  - tanpa `master.tanggal` (tanggal yang hilang di sana menghapus hari perawatan);
 *  - pulang dikenali dari kunjungannya, bukan dari kesamaan jam `pasien_pulang.TANGGAL`
 *    dengan `kunjungan.KELUAR`; satu catatan pulang per kunjungan, yang jamnya sama didahulukan.
 */
export async function queryLegRanap(dari: string, sampaiBesok: string): Promise<LegRanap[]> {
  const sql = `
    SELECT pk.RUANGAN AS ruangan,
           DATE_FORMAT(pk.MASUK, '%Y-%m-%d') AS masuk,
           DATE_FORMAT(pk.KELUAR, '%Y-%m-%d') AS keluar,
           EXISTS (
             SELECT 1 FROM ${PEND}.mutasi pm
             JOIN ${PEND}.kunjungan lanjut ON lanjut.REF = pm.NOMOR AND lanjut.STATUS IN (1, 2)
             WHERE pm.KUNJUNGAN = pk.NOMOR
           ) AS pindah,
           lpp.CARA AS cara,
           TIMESTAMPDIFF(HOUR, pp.TANGGAL, lpp.TANGGAL) AS jam,
           INSTR(rkt.TEMPAT_TIDUR, 'TRA') = 0 AS bedRl32
    FROM ${PEND}.kunjungan pk
    JOIN ${MASTER}.ruangan r ON r.ID = pk.RUANGAN AND r.JENIS_KUNJUNGAN = 3 AND INSTR(r.DESKRIPSI, 'IRNA') = 0
    JOIN ${PEND}.pendaftaran pp ON pp.NOMOR = pk.NOPEN AND pp.STATUS <> 0
    LEFT JOIN ${MASTER}.ruang_kamar_tidur rkt ON rkt.ID = pk.RUANG_KAMAR_TIDUR
    LEFT JOIN ${LAY}.pasien_pulang lpp ON lpp.ID = (
      SELECT x.ID FROM ${LAY}.pasien_pulang x
      WHERE x.KUNJUNGAN = pk.NOMOR
      ORDER BY (x.TANGGAL = pk.KELUAR) DESC, (x.STATUS <> 0) DESC, x.ID DESC
      LIMIT 1
    )
    WHERE pk.STATUS IN (1, 2) AND pk.MASUK < ? AND (pk.KELUAR >= ? OR pk.KELUAR IS NULL)`;
  type Row = { ruangan: string; masuk: string; keluar: string | null; pindah: Num; cara: Num; jam: Num; bedRl32: Num };
  const rows = await getSimgos().$queryRawUnsafe<Row[]>(sql, `${sampaiBesok} 00:00:00`, `${dari} 00:00:00`);
  return rows.map((r) => ({
    ruangan: String(r.ruangan).trim(),
    masuk: r.masuk,
    keluar: r.keluar,
    pindah: Number(r.pindah) === 1,
    cara: angka(r.cara),
    jam: angka(r.jam),
    bedRl32: Number(r.bedRl32 ?? 0) === 1,
  }));
}

/** Tabel tidak ada di instalasi SIMGOS ini (MySQL 1146). */
const tabelTidakAda = (e: unknown) => /\b1146\b|doesn't exist/i.test(`${(e as Error | null)?.message ?? ""} ${JSON.stringify((e as { meta?: unknown } | null)?.meta ?? "")}`);

/**
 * Alokasi TT SIMGOS (`informasi.tempat_tidur`, sumber kolom TT RL 3.2) per ruangan per
 * bulan: catatan pertama dalam 7 hari pertama bulan, karena catatan tanggal 1 bisa
 * tidak ada bila server mati. Tabel ini tidak ada di semua instalasi → peta kosong.
 */
export async function queryAlokasiTt(dari: string, sampai: string): Promise<Map<string, Map<string, number>>> {
  const sql = `
    SELECT RUANGAN_ID AS ruangan, DATE_FORMAT(TANGGAL, '%Y-%m-%d') AS tanggal, JUMLAH AS jumlah
    FROM ${INFO}.tempat_tidur
    WHERE TANGGAL BETWEEN ? AND ? AND DAYOFMONTH(TANGGAL) <= 7
    ORDER BY TANGGAL`;
  const out = new Map<string, Map<string, number>>();
  try {
    const rows = await getSimgos().$queryRawUnsafe<{ ruangan: string; tanggal: string; jumlah: Num }[]>(sql, dari, sampai);
    for (const r of rows) {
      const id = String(r.ruangan).trim();
      const m = out.get(id) ?? new Map<string, number>();
      out.set(id, m);
      const bulan = r.tanggal.slice(0, 7);
      if (!m.has(bulan)) m.set(bulan, Number(r.jumlah ?? 0));
    }
  } catch (e) {
    if (!tabelTidakAda(e)) throw e;
  }
  return out;
}

/** Bed aktif di master SIMGOS saat ini per ruang rawat inap; boarding/titip/ekstra/transit dipisah. */
export async function queryBedMaster(): Promise<Map<string, BedMaster>> {
  const sql = `
    SELECT k.RUANGAN AS ruangan, t.TEMPAT_TIDUR AS nama, COUNT(*) AS n
    FROM ${MASTER}.ruang_kamar_tidur t
    JOIN ${MASTER}.ruang_kamar k ON k.ID = t.RUANG_KAMAR AND k.STATUS <> 0
    JOIN ${MASTER}.ruangan r ON r.ID = k.RUANGAN AND r.JENIS_KUNJUNGAN = 3 AND r.STATUS = 1
    WHERE t.STATUS <> 0
    GROUP BY k.RUANGAN, t.TEMPAT_TIDUR`;
  const rows = await getSimgos().$queryRawUnsafe<{ ruangan: string; nama: string | null; n: Num }[]>(sql);
  const out = new Map<string, BedMaster>();
  for (const r of rows) {
    const id = String(r.ruangan).trim();
    const b = out.get(id) ?? { reguler: 0, lain: [] };
    out.set(id, b);
    const label = labelBedLain(r.nama);
    const n = Number(r.n ?? 0);
    if (label == null) {
      b.reguler += n;
      continue;
    }
    const ada = b.lain.find((x) => x.label === label);
    if (ada) ada.n += n;
    else b.lain.push({ label, n });
  }
  return out;
}

/** Kunjungan rawat jalan + IGD per bulan "YYYY-MM" (kolom rata-rata kunjungan RL 1.2). */
export async function queryKunjunganPerBulan(dari: string, sampaiBesok: string): Promise<Map<string, number>> {
  const sql = `
    SELECT DATE_FORMAT(k.MASUK, '%Y-%m') AS bulan, COUNT(*) AS n
    FROM ${PEND}.kunjungan k
    JOIN ${MASTER}.ruangan r ON r.ID = k.RUANGAN AND r.JENIS = 5 AND r.JENIS_KUNJUNGAN IN (1, 2)
    JOIN ${PEND}.pendaftaran p ON p.NOMOR = k.NOPEN AND p.STATUS IN (1, 2)
    WHERE k.STATUS IN (1, 2) AND k.MASUK >= ? AND k.MASUK < ?
    GROUP BY bulan`;
  const rows = await getSimgos().$queryRawUnsafe<{ bulan: string; n: Num }[]>(sql, `${dari} 00:00:00`, `${sampaiBesok} 00:00:00`);
  return new Map(rows.map((r) => [r.bulan, Number(r.n ?? 0)]));
}
