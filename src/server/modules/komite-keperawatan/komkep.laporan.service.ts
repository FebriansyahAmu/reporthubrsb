import "server-only";
import { tanggalHariIniWita } from "@/lib/format";
import { getAppDb } from "@/server/db/app.client";
import { hitungStatus, ringkas } from "./komkep.aturan";
import { AMBANG_BULAN } from "./komkep.constants";
import { bacaDasbor, bacaSepanjangWaktu, keDate } from "./komkep.dal";
import { opsiUnitDasbor, saringOrang, uraiSaringDasbor, type DataDasbor } from "./komkep.dasbor";
import type { AksesLaporan } from "./komkep.jaga";
import {
  laporanDisiplin,
  laporanProker,
  laporanRapat,
  laporanSip,
  laporanTenaga,
  masihTenaga,
  orangPadaPosisi,
  sipTahun,
  tahunDari,
  TAHUN_POSISI_AWAL,
  tanggalPosisi,
  type LampiranNama,
  type Laporan,
  type LaporanDisiplin,
} from "./komkep.laporan";
import { bacaPosisiAkhirTahun } from "./komkep.posisi";
import { bacaProker } from "./komkep.proker.service";
import { kiniWita } from "./komkep.rapat.aturan";
import { daftarRapat, daftarTindak } from "./komkep.rapat.service";

/**
 * Laporan tahunan (PRD Laporan §6). Bagian yang tidak boleh dilihat pembacanya tidak dibaca dari
 * database sama sekali, dan tidak ada di hasilnya. Hitungannya di komkep.laporan.ts.
 */

/** Tahun paling lama yang ditawarkan, dihitung mundur dari tahun berjalan. */
const MUNDUR_TAHUN = 10;

export type TahunLaporan = { tahun: number; ket: string };
/** Dari tahun paling awal yang punya SIP atau rapat sampai tahun berjalan. Terbaru dulu. */
async function daftarTahunLaporan(akses: AksesLaporan, tahunIni: number): Promise<TahunLaporan[]> {
  const db = getAppDb();
  const [sip, rapat] = await Promise.all([
    db.komkepIzin.aggregate({ _min: { tanggalTerbit: true }, where: { jenis: "SIP", dihapusAt: null, tenaga: { dihapusAt: null } } }),
    akses.kegiatan ? db.komkepRapat.aggregate({ _min: { tanggal: true }, where: { dihapusAt: null, ...(!akses.terbatas && { terbatas: false }) } }) : null,
  ]);
  const awal = [sip._min.tanggalTerbit, rapat?._min.tanggal].flatMap((d) => (d ? [d.getUTCFullYear()] : []));
  const mulai = Math.max(tahunIni - MUNDUR_TAHUN, Math.min(TAHUN_POSISI_AWAL, ...awal));
  return Array.from({ length: tahunIni - mulai + 1 }, (_, i) => {
    const tahun = tahunIni - i;
    return { tahun, ket: i === 0 ? "Tahun berjalan" : tahun < TAHUN_POSISI_AWAL ? "Data sebagian" : "Setahun penuh" };
  });
}

/** Keadaan orang pada tanggal posisi, urut nama. `orang` null = tidak tercatat (sebelum 2026). */
async function bacaPosisi(tahun: number, hariIni: string, kini: DataDasbor[]): Promise<{ orang: DataDasbor[] | null; perkiraan: boolean }> {
  // Tahun berjalan memakai data yang persis sama dengan dashboard.
  if (tahun === tahunDari(hariIni)) return { orang: kini, perkiraan: false };
  const akhir = await bacaPosisiAkhirTahun(tahun);
  if (!akhir) return { orang: null, perkiraan: false };
  const waktu = await bacaSepanjangWaktu();
  const urutan = new Map([...waktu.keys()].map((id, i) => [id, i]));
  const urut = (d: DataDasbor) => urutan.get(d.orang.id) ?? waktu.size;
  const orang = orangPadaPosisi(akhir.orang, waktu, tanggalPosisi(tahun, hariIni), tanggalHariIniWita).sort((a, b) => urut(a) - urut(b));
  return { orang, perkiraan: akhir.perkiraan };
}

async function bacaDisiplin(tahun: number, orang: readonly DataDasbor[] | null, posisi: string): Promise<LaporanDisiplin | null> {
  if (!orang) return null;
  const baris = await getAppDb().komkepDisiplin.findMany({
    where: { dihapusAt: null, tanggal: { gte: keDate(`${tahun}-01-01`), lte: keDate(posisi) } },
    select: { tenagaId: true, tindakan: true, selesaiAt: true },
  });
  const tercatat = new Set(orang.map((o) => o.orang.id));
  return laporanDisiplin(
    baris
      .filter((t) => tercatat.has(t.tenagaId))
      .map((t) => ({ tenagaId: t.tenagaId, tindakan: t.tindakan, selesai: t.selesaiAt !== null && tanggalHariIniWita(t.selesaiAt) <= posisi })),
  );
}

export type HasilLaporan = { laporan: Laporan; daftarTahun: TahunLaporan[]; nama: LampiranNama | null };

/** `cari` = parameter alamat (tahun, profesi, unit); yang tidak dikenal jatuh ke tahun berjalan dan "semua". */
export async function bacaLaporan(cari: { get(k: string): string | null }, akses: AksesLaporan, opsi: { nama?: boolean } = {}): Promise<HasilLaporan> {
  const kini = kiniWita();
  const hariIni = kini.tanggal;
  const [daftarTahun, sekarang] = await Promise.all([daftarTahunLaporan(akses, tahunDari(hariIni)), bacaDasbor()]);
  const { tahun } = daftarTahun.find((t) => String(t.tahun) === cari.get("tahun")) ?? daftarTahun[0];
  const posisi = tanggalPosisi(tahun, hariIni);
  const izinRapat = { lihat: akses.terbatas, ubah: false };
  const { orang, perkiraan } = await bacaPosisi(tahun, hariIni, sekarang);
  const [disiplin, rapat, tindak, proker] = await Promise.all([
    akses.disiplin ? bacaDisiplin(tahun, orang, posisi) : undefined,
    akses.kegiatan ? daftarRapat(tahun, izinRapat, kini) : undefined,
    akses.kegiatan ? daftarTindak(tahun, izinRapat, kini) : undefined,
    akses.kegiatan ? bacaProker(tahun, izinRapat, hariIni) : undefined,
  ]);

  // Tanpa keadaan akhir tahunnya, unit orang pada tahun itu tidak diketahui: hanya profesi yang bisa disaring.
  const opsiUnit = orang ? opsiUnitDasbor(orang) : [];
  const saring = uraiSaringDasbor(cari, opsiUnit);
  const terpilih = saringOrang(orang ?? sekarang, saring);
  const laporan: Laporan = {
    tahun,
    hariIni,
    posisi,
    sementara: tahun === tahunDari(hariIni),
    perkiraan,
    adaTenaga: sekarang.length > 0 || Boolean(orang?.length),
    saring,
    opsiUnit,
    tenaga: orang && laporanTenaga(terpilih),
    sip: laporanSip(terpilih, tahun, posisi, AMBANG_BULAN, orang !== null),
    disiplin,
    rapat: rapat && laporanRapat(rapat, tindak ?? [], tahun),
    proker: proker && laporanProker(proker),
    temuan: ringkas(saringOrang(sekarang, saring), hariIni, AMBANG_BULAN).temuan,
  };
  return { laporan, daftarTahun, nama: opsi.nama ? lampiranNama(orang && terpilih, terpilih, tahun, posisi) : null };
}

function lampiranNama(padaPosisi: DataDasbor[] | null, terpilih: DataDasbor[], tahun: number, posisi: string): LampiranNama {
  return {
    tenaga:
      padaPosisi &&
      padaPosisi
        .filter(masihTenaga)
        .map((orang) => {
          const h = hitungStatus(orang, posisi, AMBANG_BULAN);
          return { orang, sampai: h.sip?.sampai ?? null, berlaku: h.sipBerlaku };
        }),
    ...sipTahun(terpilih, tahun),
  };
}
