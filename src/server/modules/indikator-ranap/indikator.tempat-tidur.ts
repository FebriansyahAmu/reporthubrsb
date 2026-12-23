import "server-only";
import { tanggalHariIniWita } from "@/lib/format";
import { getAppDb } from "@/server/db/app.client";
import { isSimgosConfigured } from "@/server/lib/env";
import { ConflictError, ValidationError } from "@/server/lib/errors";
import { AKSI_TEMPAT_TIDUR } from "./indikator.constants";
import { queryAlokasiTt, queryBedMaster } from "./indikator.dal";
import { tempatTidurBawaan, tetapanBerlaku } from "./indikator.hitung";
import { ruangIndikator } from "./indikator.ruang";
import type { SimpanTempatTidurInput } from "./indikator.schema";
import type { DaftarTt, ItemTt, TetapanTt } from "./indikator.types";

/** Jumlah tempat tidur per ruang yang ditetapkan petugas (DB aplikasi `rl31_tempat_tidur`). */

export type AktorTt = { id: string; nama: string; ip: string | null };

/** Tabel belum dibuat (migrasi belum dijalankan): Prisma P2021. Laporan tetap jalan dengan jumlah dari SIMGOS. */
const tabelBelumAda = (e: unknown) => (e as { code?: string } | null)?.code === "P2021";
const awalBulan = (bulan: string) => new Date(`${bulan}-01T00:00:00Z`);

export async function bacaTetapanTt(): Promise<{ siap: boolean; tetapan: TetapanTt[] }> {
  try {
    const rows = await getAppDb().rl31TempatTidur.findMany({ orderBy: [{ ruanganId: "asc" }, { berlakuMulai: "asc" }] });
    return {
      siap: true,
      tetapan: rows.map((r) => ({
        ruanganId: r.ruanganId,
        mulai: r.berlakuMulai.toISOString().slice(0, 7),
        jumlah: r.jumlah,
        keterangan: r.keterangan,
        oleh: r.diubahOlehNama,
        at: r.updatedAt.toISOString(),
      })),
    };
  } catch (e) {
    if (tabelBelumAda(e)) return { siap: false, tetapan: [] };
    throw e;
  }
}

/** Isi panel: semua ruang rawat inap dengan jumlah TT yang berlaku pada bulan itu. */
export async function daftarTempatTidur(bulan: string): Promise<DaftarTt> {
  const { siap, tetapan } = await bacaTetapanTt();
  if (!isSimgosConfigured()) return { siap, bulan, ruangan: [] };
  const [ruang, sensus, master] = await Promise.all([ruangIndikator(), queryAlokasiTt(`${bulan}-01`, `${bulan}-07`), queryBedMaster()]);
  const sumber = { tetapan, sensus, master: new Map([...master].map(([id, b]) => [id, b.reguler])) };

  const ruangan = ruang.map((r): ItemTt => {
    const t = tetapanBerlaku(tetapan, r.id, bulan);
    const nanti = tetapan.find((x) => x.ruanganId === r.id && x.mulai > bulan);
    return {
      id: r.id,
      nama: r.nama,
      aktif: r.aktif,
      kelompok: r.kelompok,
      bawaan: tempatTidurBawaan(sumber, r.id, bulan),
      master: master.get(r.id) ?? { reguler: 0, lain: [] },
      tetapan: t?.jumlah != null ? { jumlah: t.jumlah, mulai: t.mulai, keterangan: t.keterangan, oleh: t.oleh, at: t.at } : null,
      berikutnya: nanti ? { mulai: nanti.mulai, jumlah: nanti.jumlah } : null,
    };
  });
  return { siap, bulan, ruangan: ruangan.filter((r) => r.aktif || r.tetapan || r.bawaan.jumlah > 0) };
}

const galat = (pesan: string) => new ValidationError({ formErrors: [pesan], fieldErrors: {} });
const isBentrok = (e: unknown) => ["P2002", "P2034"].includes((e as { code?: string } | null)?.code ?? "");

/**
 * Tetapkan jumlah TT mulai awal suatu bulan. Bulan-bulan sebelumnya tidak berubah, jadi
 * laporan lama tetap. `jumlah` null menghentikan tetapan mulai bulan itu (kembali ikut
 * SIMGOS). Perubahan dan satu jejak audit ditulis dalam SATU transaksi.
 */
export async function simpanTempatTidur(input: SimpanTempatTidurInput, aktor: AktorTt): Promise<DaftarTt> {
  if (input.mulai > tanggalHariIniWita().slice(0, 7)) throw galat("Bulan berlaku tidak boleh melewati bulan berjalan");
  const daftar = await daftarTempatTidur(input.mulai);
  if (!daftar.siap) throw new ConflictError("Tabel jumlah tempat tidur belum dibuat. Jalankan migrasi laporan RL terlebih dahulu.");
  const dikenal = new Map(daftar.ruangan.map((r) => [r.id, r]));
  for (const p of input.perubahan) if (!dikenal.has(p.ruanganId)) throw galat(`Ruangan ${p.ruanganId} bukan ruang rawat inap`);

  const { tetapan } = await bacaTetapanTt();
  const keterangan = input.keterangan || null;
  const efektif = input.perubahan
    .map((p) => {
      const kini = tetapanBerlaku(tetapan, p.ruanganId, input.mulai);
      const sebelum = tetapan.filter((t) => t.ruanganId === p.ruanganId && t.mulai < input.mulai).at(-1);
      return { ...p, dari: kini?.jumlah ?? null, ketLama: kini?.keterangan ?? null, tetapanSebelum: sebelum?.jumlah != null };
    })
    .filter((p) => p.dari !== p.jumlah || (p.jumlah != null && keterangan != null && keterangan !== p.ketLama));
  if (efektif.length === 0) return daftar;

  const db = getAppDb();
  const berlakuMulai = awalBulan(input.mulai);
  try {
    await db.$transaction([
      ...efektif.map((p) => {
        const kunci = { ruanganId: p.ruanganId, berlakuMulai };
        // Tidak ada tetapan sebelumnya yang perlu dihentikan → cukup hapus barisnya.
        if (p.jumlah == null && !p.tetapanSebelum) return db.rl31TempatTidur.deleteMany({ where: kunci });
        const data = {
          jumlah: p.jumlah,
          keterangan,
          ruanganNama: dikenal.get(p.ruanganId)!.nama.slice(0, 191),
          diubahOlehId: aktor.id,
          diubahOlehNama: aktor.nama,
        };
        return db.rl31TempatTidur.upsert({ where: { ruanganId_berlakuMulai: kunci }, create: { ...kunci, ...data }, update: data });
      }),
      db.auditLog.create({
        data: {
          actorId: aktor.id,
          actorName: aktor.nama,
          action: AKSI_TEMPAT_TIDUR,
          targetId: "rl31_tempat_tidur",
          metadata: { mulai: input.mulai, keterangan, perubahan: efektif.map((p) => ({ ruanganId: p.ruanganId, dari: p.dari, ke: p.jumlah })) },
          ip: aktor.ip,
        },
      }),
    ]);
  } catch (e) {
    if (isBentrok(e)) throw new ConflictError("Jumlah tempat tidur ini baru saja diubah petugas lain. Buka ulang panel lalu simpan lagi.");
    throw e;
  }
  return daftarTempatTidur(input.mulai);
}
