import { z } from "zod";
import { BELUM_DITEMPATKAN } from "./komkep.aturan";
import {
  ALASAN_MIN,
  BATAS,
  JENIS_IZIN,
  JENIS_KELAMIN,
  JENIS_PROSES,
  KEPEGAWAIAN,
  PENDIDIKAN,
  PROFESI,
  STATUS_KERJA,
  TAHAP_PROSES,
} from "./komkep.constants";
import { uraiTanggal } from "./komkep.impor";
import { normalNip } from "./komkep.nip";

/** Pemeriksa isian formulir (komkep.isian.ts) → nilai kolom. Pesan tampil di bawah kolomnya. */

// Batas panjang diperiksa di sini karena DB memotong diam-diam (sql_mode tidak strict).
export const teks = (maks: number, judul: string) =>
  z
    .string()
    .transform((s) => s.replace(/[\s\p{Cc}]+/gu, " ").trim())
    .pipe(z.string().max(maks, `${judul} paling banyak ${maks} huruf.`));
export const wajib = (maks: number, judul: string) => teks(maks, judul).pipe(z.string().regex(/[\p{L}\p{N}]/u, `${judul} wajib diisi.`));
/** Teks bebas: baris baru dipertahankan. */
export const paragraf = (maks: number, judul: string) =>
  z
    .string()
    .transform((s) => s.replace(/\r\n?/g, "\n").replace(/(?:[^\S\n]|[^\P{Cc}\n])+/gu, " ").replace(/ ?\n ?/g, "\n").trim())
    .pipe(z.string().max(maks, `${judul} paling banyak ${maks} huruf.`));

export const kode = <K extends string>(daftar: Record<K, string>, judul: string) =>
  z.enum(Object.keys(daftar) as [K, ...K[]], { error: `Pilih ${judul}.` });

const idOpsional = z
  .string()
  .max(30)
  .transform((s) => s || null);
export const versi = z.number().int().positive();

/** "05/01/2026" → ISO; kosong → null. */
export const tanggal = z.string().transform((s, ctx) => {
  const t = s.trim();
  if (!t) return null;
  const iso = uraiTanggal(t);
  if (!iso) ctx.addIssue("Tanggal tidak ada atau tidak terbaca. Tulis seperti 05/01/2026.");
  else if (iso < "1940-01-01" || iso > "2100-12-31") ctx.addIssue("Periksa tahunnya.");
  else return iso;
  return z.NEVER;
});

const kolomTenaga = z.object({
  gelarDepan: teks(BATAS.gelarDepan, "Gelar depan"),
  nama: wajib(BATAS.nama, "Nama"),
  gelarBelakang: teks(BATAS.gelarBelakang, "Gelar belakang"),
  // NIP yang belum benar tetap boleh disimpan; layar menandainya "perlu diperbaiki".
  nip: z
    .string()
    .transform(normalNip)
    .pipe(z.string().regex(/^\d*$/, "NIP hanya berisi angka.").max(BATAS.nip, `NIP paling banyak ${BATAS.nip} angka.`))
    .transform((s) => s || null),
  jenisKelamin: z
    .union([kode(JENIS_KELAMIN, "jenis kelamin"), z.literal("")], { error: "Pilih jenis kelamin." })
    .transform((s) => s || null),
  tanggalLahir: tanggal,
  profesi: kode(PROFESI, "profesi"),
  pendidikan: kode(PENDIDIKAN, "pendidikan"),
  kepegawaian: kode(KEPEGAWAIAN, "status kepegawaian"),
  golongan: teks(BATAS.golongan, "Pangkat/golongan"),
  jabatan: teks(BATAS.jabatan, "Jabatan"),
  statusKerja: kode(STATUS_KERJA, "status kerja"),
  unitId: idOpsional,
  unitRangkapId: idOpsional,
  catatan: paragraf(BATAS.catatan, "Catatan"),
});

const periksaUnit = (d: { unitId: string | null; unitRangkapId: string | null }, ctx: z.RefinementCtx) => {
  if (!d.unitRangkapId) return;
  if (!d.unitId) ctx.addIssue({ code: "custom", path: ["unitId"], message: "Pilih unit utamanya dulu, baru unit rangkap." });
  else if (d.unitId === d.unitRangkapId) {
    ctx.addIssue({ code: "custom", path: ["unitRangkapId"], message: "Unit rangkap harus berbeda dari unit utama." });
  }
};

export const skemaTenagaUbah = kolomTenaga.extend({ versi }).superRefine(periksaUnit);
export type NilaiTenaga = z.output<typeof kolomTenaga>;

const isiIzin = {
  nomor: teks(BATAS.nomorIzin, "Nomor"),
  penerbit: teks(BATAS.penerbit, "Penerbit"),
  terbit: tanggal,
  sampai: tanggal,
};
const kolomIzin = z.object({
  jenis: z.enum(Object.keys(JENIS_IZIN) as [keyof typeof JENIS_IZIN]),
  ...isiIzin,
  nomor: wajib(BATAS.nomorIzin, "Nomor"),
});

const periksaIzin = (d: { jenis: string; terbit: string | null; sampai: string | null }, ctx: z.RefinementCtx) => {
  if (d.jenis === "SIP" && !d.sampai) {
    ctx.addIssue({ code: "custom", path: ["sampai"], message: "Isi tanggal berakhirnya SIP." });
  }
  if (d.terbit && d.sampai && d.sampai <= d.terbit) {
    ctx.addIssue({ code: "custom", path: ["sampai"], message: "Harus setelah tanggal terbit." });
  }
};

/**
 * Tambah orang, boleh sekaligus dengan SIP-nya. SIP dianggap diisi bila salah satu kolomnya
 * terisi atau berkasnya dipilih (`adaBerkas`; berkasnya menyusul lewat API unggah).
 * `orangBerbeda`: pengguna sudah memastikan orang senama itu memang orang lain.
 */
export const skemaTenagaBaru = kolomTenaga
  .extend({
    nomor: isiIzin.nomor.default(""),
    penerbit: isiIzin.penerbit.default(""),
    terbit: isiIzin.terbit.default(null),
    sampai: isiIzin.sampai.default(null),
    adaBerkas: z.boolean().default(false),
    orangBerbeda: z.boolean().default(false),
  })
  .superRefine(periksaUnit)
  .superRefine((d, ctx) => {
    if (!d.adaBerkas && !d.nomor && !d.penerbit && !d.terbit && !d.sampai) return;
    if (!/[\p{L}\p{N}]/u.test(d.nomor)) ctx.addIssue({ code: "custom", path: ["nomor"], message: "Nomor wajib diisi." });
    periksaIzin({ ...d, jenis: "SIP" }, ctx);
  });

/** `proses`: pengurusan berjalan yang selesai dengan terbitnya SIP ini. */
export const skemaIzinBaru = kolomIzin
  .extend({ proses: z.object({ id: z.string().min(1).max(30), versi }).nullable().default(null) })
  .superRefine(periksaIzin);
export const skemaIzinUbah = kolomIzin.extend({ versi }).superRefine(periksaIzin);
export type NilaiIzin = z.output<typeof kolomIzin>;

const kolomProses = z.object({
  jenis: kode(JENIS_PROSES, "jenis pengurusan"),
  tahap: kode(TAHAP_PROSES, "tahap"),
  mulai: tanggal,
  target: tanggal,
  kendala: paragraf(BATAS.kendala, "Kendala"),
});
const periksaProses = (d: { mulai: string | null; target: string | null }, ctx: z.RefinementCtx) => {
  if (d.mulai && d.target && d.target < d.mulai) {
    ctx.addIssue({ code: "custom", path: ["target"], message: "Tidak boleh sebelum tanggal mulai." });
  }
};
export const skemaProsesBaru = kolomProses.superRefine(periksaProses);
export const skemaProsesUbah = kolomProses.extend({ versi }).superRefine(periksaProses);
export type NilaiProses = z.output<typeof kolomProses>;

/** Menghapus atau membatalkan: alasan wajib dan tercatat. */
export const skemaAlasan = z.object({
  alasan: teks(BATAS.alasan, "Alasan").pipe(z.string().min(ALASAN_MIN, `Tulis alasannya, paling sedikit ${ALASAN_MIN} huruf.`)),
  versi,
});

/** Berkas tidak punya versi: penggantinya ber-ID lain, jadi yang lama tidak akan salah terhapus. */
export const skemaHapusBerkas = skemaAlasan.pick({ alasan: true });

const kolomUnit = z.object({
  nama: wajib(BATAS.namaUnit, "Nama unit"),
  kelompok: wajib(BATAS.kelompokUnit, "Kelompok").pipe(
    z.string().refine((s) => s.toLowerCase() !== BELUM_DITEMPATKAN.toLowerCase(), "Nama ini dipakai untuk orang tanpa unit. Pilih nama lain."),
  ),
  pelayanan: z.boolean(),
  aktif: z.boolean(),
});
export const skemaUnitBaru = kolomUnit;
/** `diubahAt`: penanda versi (unit tidak punya kolom versi). */
export const skemaUnitUbah = kolomUnit.extend({ diubahAt: z.iso.datetime() });
export type NilaiUnit = z.output<typeof kolomUnit>;
