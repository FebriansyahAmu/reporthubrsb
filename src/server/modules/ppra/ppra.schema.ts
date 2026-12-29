import { z } from "zod";
import { rl35QuerySchema } from "@/server/modules/rl35/rl35.schema";
import { KUNCI_LAYANAN, MAKS_PERUBAHAN_OBAT } from "./ppra.constants";

export const UKURAN_HALAMAN_PPRA = 25;

const saringan = z.object({
  layanan: z.enum(["semua", ...KUNCI_LAYANAN]).default("semua"),
  /** ID zat (`ZAT`); kosong = semua antibiotik. */
  obat: z.string().regex(/^[a-z-]{0,40}$/, "Obat tidak dikenal").default(""),
  /** Nama pasien atau nomor rekam medis. */
  cari: z.string().trim().max(60).default(""),
});

/** Tanggal resep (≤ 366 hari) + saringan. Tanggal dan kata kunci di-bind di DAL. */
export const ppraEksporSchema = rl35QuerySchema.and(saringan);
export const ppraQuerySchema = ppraEksporSchema.and(z.object({ halaman: z.coerce.number().int().min(1).max(10_000).default(1) }));
export type PpraEkspor = z.infer<typeof ppraEksporSchema>;
export type PpraQuery = z.infer<typeof ppraQuerySchema>;

/** `tujuan`: hitung, jangan hitung, atau kembali ke bawaan (menurut nama obatnya). */
export const simpanPetaObatSchema = z.strictObject({
  perubahan: z
    .array(z.strictObject({ barangId: z.number().int().min(1).max(32767), tujuan: z.enum(["hitung", "kecualikan", "bawaan"]) }))
    .min(1, "Tidak ada perubahan")
    .max(MAKS_PERUBAHAN_OBAT)
    .refine((xs) => new Set(xs.map((x) => x.barangId)).size === xs.length, "Obat ganda dalam satu permintaan"),
});
export type SimpanPetaObat = z.infer<typeof simpanPetaObatSchema>;
export type TujuanObat = SimpanPetaObat["perubahan"][number]["tujuan"];
