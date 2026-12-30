import "server-only";
import { z } from "zod";
import { tanggalHariIniWita } from "@/lib/format";
import { getAppDb } from "@/server/db/app.client";
import { KEPEGAWAIAN, PENDIDIKAN, PROFESI, STATUS_KERJA } from "./komkep.constants";
import { TAHUN_PROKER_AWAL } from "./komkep.proker.constants";

/**
 * Keadaan tenaga per 31 Desember, bahan laporan tahunan (PRD Laporan §6.3). Tabel tenaga
 * hanya menyimpan keadaan terkini, jadi salinannya dibuat tepat sebelum perubahan pertama
 * di tahun berikutnya. Selama belum ada perubahan, keadaan sekarang sama dengan 31 Desember.
 */

const kode = <K extends string>(daftar: Record<K, unknown>) => z.enum(Object.keys(daftar) as [K, ...K[]]);
const skemaUnit = z.object({ nama: z.string(), kelompok: z.string(), pelayanan: z.boolean() }).nullable();
const skemaKeadaan = z.array(
  z.object({
    id: z.string(),
    profesi: kode(PROFESI),
    pendidikan: kode(PENDIDIKAN),
    kepegawaian: kode(KEPEGAWAIAN),
    jabatan: z.string(),
    statusKerja: kode(STATUS_KERJA),
    unit: skemaUnit,
    unitRangkap: skemaUnit,
  }),
);
export type KeadaanOrang = z.output<typeof skemaKeadaan>[number];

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

/** `perkiraan`: salinannya tidak ada padahal datanya sudah berubah, jadi yang dipakai keadaan terkini. */
export type PosisiAkhirTahun = { orang: KeadaanOrang[]; perkiraan: boolean };

/** Keadaan per 31 Desember tahun yang sudah lewat. null = sebelum data dicatat di aplikasi. */
export async function bacaPosisiAkhirTahun(tahun: number): Promise<PosisiAkhirTahun | null> {
  if (tahun < TAHUN_PROKER_AWAL) return null;
  const db = getAppDb();
  const salinan = await db.komkepPosisi.findUnique({ where: { tahun }, select: { isi: true } });
  if (salinan) return { orang: skemaKeadaan.parse(salinan.isi), perkiraan: false };
  const [kini, perubahan] = await Promise.all([
    bacaKeadaan(),
    db.komkepLog.findFirst({ where: { createdAt: { gte: new Date(`${tahun + 1}-01-01T00:00:00+08:00`) } }, select: { id: true } }),
  ]);
  return { orang: skemaKeadaan.parse(kini), perkiraan: perubahan !== null };
}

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
