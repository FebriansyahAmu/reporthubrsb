import { z } from "zod";
import { rl35QuerySchema } from "@/server/modules/rl35/rl35.schema";

/** Periode: bulan, triwulan, atau rentang ≤ 366 hari — aturan sama dengan RL 3.5. */
export const rl38QuerySchema = rl35QuerySchema;
export type Rl38Query = z.infer<typeof rl38QuerySchema>;

/** `baris` hanya untuk Excel: bawaannya tanpa baris bernilai 0. PDF selalu memuat formulir lengkap. */
export const eksporRl38Schema = z.object({
  format: z.enum(["xlsx", "pdf"]).default("xlsx"),
  baris: z.enum(["terisi", "semua"]).default("terisi"),
  /** Hitung Jenis Lekosit (1.6): rata-rata per komponen, atau digabung jadi satu angka. Excel & PDF. */
  hitungJenis: z.enum(["komponen", "gabung"]).default("komponen"),
});

/**
 * Perubahan pemetaan satu unit (parameter hasil; 0 = seluruh tindakan).
 * `tujuan` = ID baris RL 3.8, "kecualikan" (tidak dilaporkan), atau
 * "kosongkan" (kembali ke pemetaan bawaan).
 */
export const simpanPemetaanRl38Schema = z.strictObject({
  perubahan: z
    .array(
      z.strictObject({
        tindakanId: z.number().int().min(1).max(32_767),
        parameterId: z.number().int().min(0).max(2_147_483_647),
        tujuan: z.union([z.number().int().min(1).max(65_535), z.literal("kecualikan"), z.literal("kosongkan")]),
      }),
    )
    .min(1, "Tidak ada perubahan")
    .max(200)
    .refine(
      (xs) => new Set(xs.map((x) => `${x.tindakanId}:${x.parameterId}`)).size === xs.length,
      "Pemeriksaan ganda dalam satu permintaan",
    ),
});

export type SimpanPemetaanRl38Input = z.infer<typeof simpanPemetaanRl38Schema>;
export type TujuanPetaRl38 = SimpanPemetaanRl38Input["perubahan"][number]["tujuan"];
