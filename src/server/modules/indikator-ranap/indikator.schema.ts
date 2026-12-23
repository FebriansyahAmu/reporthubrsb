import { z } from "zod";
import { RUANGAN_ID_RE } from "@/server/modules/rl32/rl32.schema";
import { MAKS_TT, METODE_HP, TAHUN_AWAL_INDIKATOR } from "./indikator.constants";

/** Periode laporan: satu tahun, atau satu bulan bila `bulan` diisi. Batas "tidak melewati bulan berjalan" dijaga di service. */
export const indikatorQuerySchema = z.object({
  tahun: z.coerce.number().int().min(TAHUN_AWAL_INDIKATOR, `Data tersedia sejak ${TAHUN_AWAL_INDIKATOR}`).max(2100),
  bulan: z.coerce.number().int().min(1).max(12).optional(),
  hp: z.enum(METODE_HP).default("sensus"),
});
export type IndikatorQuery = z.infer<typeof indikatorQuerySchema>;

export const eksporIndikatorSchema = z.object({ format: z.enum(["xlsx", "pdf"]).default("xlsx") });

/** Bulan "YYYY-MM" sejak data tersedia. */
const BULAN = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Format bulan harus YYYY-MM")
  .refine((b) => Number(b.slice(0, 4)) >= TAHUN_AWAL_INDIKATOR, `Data tersedia sejak ${TAHUN_AWAL_INDIKATOR}`);

export const bulanTtSchema = z.object({ bulan: BULAN });

/** Jumlah TT per ruang, berlaku mulai awal `mulai`; `jumlah` null = kembali ikut SIMGOS. */
export const simpanTempatTidurSchema = z.strictObject({
  mulai: BULAN,
  /** Dasar penetapan, mis. nomor SK Direktur. */
  keterangan: z.string().trim().max(191, "Dasar penetapan maksimal 191 karakter").default(""),
  perubahan: z
    .array(
      z.strictObject({
        ruanganId: z.string().regex(RUANGAN_ID_RE, "ID ruangan tidak valid"),
        jumlah: z.number().int("Jumlah tempat tidur harus bilangan bulat").min(0).max(MAKS_TT, `Jumlah tempat tidur maksimal ${MAKS_TT}`).nullable(),
      }),
    )
    .min(1, "Tidak ada perubahan")
    .max(200)
    .refine((xs) => new Set(xs.map((x) => x.ruanganId)).size === xs.length, "Ruangan ganda dalam satu permintaan"),
});
export type SimpanTempatTidurInput = z.infer<typeof simpanTempatTidurSchema>;
