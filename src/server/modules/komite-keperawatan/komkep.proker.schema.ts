import { z } from "zod";
import { ALASAN_MIN, BATAS } from "./komkep.constants";
import { uraiBulan } from "./komkep.proker.aturan";
import {
  BATAS_PROKER,
  CATATAN_PELAKSANAAN,
  JENIS_BERNOMOR,
  JENIS_DOKUMEN,
  JENIS_PER_TAUTAN,
  KELOMPOK_PROKER,
  TAHUN_PROKER_AWAL,
  type KelompokProker,
} from "./komkep.proker.constants";
import { kode, paragraf, tanggal, teks, versi, wajib } from "./komkep.schema";

/** Pemeriksa isian Program Kerja dan Dokumen (komkep.proker.isian.ts) → nilai kolom. */

const tahun = z.number().int().min(TAHUN_PROKER_AWAL).max(2100);
const id = z.string().min(1).max(30);
const centang = z.enum(["ya", ""]).transform((s) => s === "ya");
const kelompok = z.enum(Object.keys(KELOMPOK_PROKER) as [KelompokProker], { error: "Pilih kelompoknya." });

/** Tahun di alamat ("2027") → angka; yang bukan tahun = tidak ada. */
export const skemaTahunAlamat = z.string().regex(/^\d{4}$/).transform(Number).pipe(tahun);

const bulan = z
  .string()
  .max(60)
  .transform((s, ctx) => {
    const daftar = uraiBulan(s);
    if (daftar && daftar.length > 0) return daftar;
    ctx.addIssue(daftar ? "Pilih paling sedikit satu bulan." : "Ada bulan yang tidak dikenal.");
    return z.NEVER;
  });

/** Wajib tidaknya bergantung pada keadaan program kerja: diperiksa layanan. */
const alasanBolehKosong = teks(BATAS.alasan, "Alasan")
  .refine((s) => s === "" || s.length >= ALASAN_MIN, `Tulis alasannya, paling sedikit ${ALASAN_MIN} huruf.`)
  .default("");

export const skemaProkerBaru = z.object({ tahun, dari: tahun.nullable() });

const target = z
  .string()
  .trim()
  .regex(/^\d{1,3}$/, "Isi angka 1 sampai 100.")
  .transform(Number)
  .pipe(z.number().min(1, "Isi angka 1 sampai 100.").max(100, "Isi angka 1 sampai 100."));
export const skemaPenetapan = z.object({ tanggal, target, versi });

const kolomKegiatan = z.object({
  kelompok,
  nama: wajib(BATAS_PROKER.nama, "Nama kegiatan"),
  bulan,
  bersyarat: centang,
  perluLaporan: centang,
  keterangan: paragraf(BATAS_PROKER.keterangan, "Keterangan"),
  alasan: alasanBolehKosong,
});
export const skemaKegiatanBaru = kolomKegiatan.extend({ tahun });
export const skemaKegiatanUbah = kolomKegiatan.extend({ versi });
export type NilaiKegiatanBaru = z.output<typeof skemaKegiatanBaru>;

export const skemaJadwalUbah = z.object({
  kegiatan: z.array(z.object({ id, versi, bulan })).min(1).max(BATAS_PROKER.kegiatanPerTahun),
  alasan: alasanBolehKosong,
});

/**
 * Isian yang tidak berlaku untuk pilihannya dikosongkan sebelum diperiksa: kolomnya tidak tampil
 * di layar, jadi sisanya tidak boleh tersimpan diam-diam ataupun menggagalkan penyimpanan.
 */
function hanyaYangBerlaku(d: unknown): unknown {
  if (typeof d !== "object" || d === null) return d;
  const { catatan } = d as { catatan?: unknown };
  return { ...d, ...(catatan !== "SELESAI" && { mulai: "", selesai: "", hasil: "" }), ...(catatan === "NIHIL" && { hambatan: "" }) };
}

const kolomPelaksanaan = z.object({
  catatan: kode(CATATAN_PELAKSANAAN, "keadaannya"),
  mulai: tanggal,
  selesai: tanggal,
  hasil: paragraf(BATAS_PROKER.hasil, "Hasil"),
  hambatan: paragraf(BATAS_PROKER.hasil, "Hambatan"),
  versi,
});
export const skemaPelaksanaan = z
  .preprocess(hanyaYangBerlaku, kolomPelaksanaan)
  .superRefine((d, ctx) => {
    if (d.catatan === "TIDAK" && !d.hambatan) ctx.addIssue({ code: "custom", path: ["hambatan"], message: "Tulis hambatannya." });
    if (d.catatan !== "SELESAI") return;
    if (!d.mulai) ctx.addIssue({ code: "custom", path: ["mulai"], message: "Isi tanggal pelaksanaannya." });
    else if (d.selesai && d.selesai < d.mulai) {
      ctx.addIssue({ code: "custom", path: ["selesai"], message: "Tidak boleh sebelum tanggal pelaksanaan." });
    }
  });
export type NilaiPelaksanaan = z.output<typeof skemaPelaksanaan>;

const kolomDokumen = z.object({
  jenis: kode(JENIS_DOKUMEN, "jenis dokumen"),
  judul: wajib(BATAS_PROKER.judul, "Judul"),
  nomor: teks(BATAS_PROKER.nomor, "Nomor"),
  tanggal: tanggal.pipe(z.string({ error: "Isi tanggal dokumen." })),
  kelompok: z.union([kelompok, z.literal("")]).transform((s) => s || null),
  terbatas: centang,
});
const periksaNomor = (d: { jenis: keyof typeof JENIS_DOKUMEN; nomor: string }, ctx: z.RefinementCtx) => {
  if (JENIS_BERNOMOR.includes(d.jenis) && !/[\p{L}\p{N}]/u.test(d.nomor)) {
    ctx.addIssue({ code: "custom", path: ["nomor"], message: `Nomor ${JENIS_DOKUMEN[d.jenis]} wajib diisi.` });
  }
};
export const skemaDokumenBaru = kolomDokumen
  .extend({ tautan: z.enum(Object.keys(JENIS_PER_TAUTAN) as [keyof typeof JENIS_PER_TAUTAN]), tautanId: z.string().max(30) })
  .superRefine(periksaNomor);
export const skemaDokumenUbah = kolomDokumen.extend({ versi }).superRefine(periksaNomor);
export type NilaiDokumenBaru = z.output<typeof skemaDokumenBaru>;
