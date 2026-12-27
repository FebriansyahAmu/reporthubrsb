import "server-only";
import { tanggalHariIniWita } from "@/lib/format";
import { getAppDb } from "@/server/db/app.client";
import { TAHUN_PROKER_AWAL } from "./komkep.proker.constants";

/**
 * Keadaan tenaga per 31 Desember, bahan laporan tahunan (PRD Laporan §6.3). Tabel tenaga
 * hanya menyimpan keadaan terkini, jadi salinannya dibuat tepat sebelum perubahan pertama
 * di tahun berikutnya. Selama belum ada perubahan, keadaan sekarang sama dengan 31 Desember.
 */

/** Tahun terakhir yang salinannya sudah pasti ada: cukup diperiksa sekali per proses server. */
let lengkapSampai = 0;

const PILIH_UNIT = { select: { nama: true, kelompok: true, pelayanan: true } } as const;

/** Tanpa nama dan NIP. SIP tidak ikut: masa berlakunya selalu bisa dihitung dari tanggalnya. */
const bacaKeadaan = () =>
  getAppDb().komkepTenaga.findMany({
    where: { dihapusAt: null },
    orderBy: { id: "asc" },
    select: {
      id: true,
      profesi: true,
      pendidikan: true,
      kepegawaian: true,
      jabatan: true,
      statusKerja: true,
      unit: PILIH_UNIT,
      unitRangkap: PILIH_UNIT,
    },
  });

/**
 * Panggil sebelum mengubah data tenaga. Kegagalannya tidak menghalangi perubahan itu:
 * mencatat SIP lebih penting daripada salinan untuk laporan.
 */
export async function simpanPosisiAkhirTahun(hariIni = tanggalHariIniWita()): Promise<void> {
  const tahunLalu = Number(hariIni.slice(0, 4)) - 1;
  if (tahunLalu < TAHUN_PROKER_AWAL || tahunLalu <= lengkapSampai) return;
  try {
    const ada = new Set((await getAppDb().komkepPosisi.findMany({ select: { tahun: true } })).map((p) => p.tahun));
    const kurang: number[] = [];
    for (let t = TAHUN_PROKER_AWAL; t <= tahunLalu; t++) if (!ada.has(t)) kurang.push(t);
    if (kurang.length > 0) {
      const isi = await bacaKeadaan();
      // Dua perubahan serentak: yang tersimpan lebih dulu menang (kunci utama `tahun`).
      await getAppDb().komkepPosisi.createMany({ data: kurang.map((tahun) => ({ tahun, isi })), skipDuplicates: true });
    }
    lengkapSampai = tahunLalu;
  } catch (e) {
    console.error("[komkep.posisi] keadaan akhir tahun belum tersimpan", e);
  }
}
