import { z } from "zod";
import { rl35QuerySchema } from "@/server/modules/rl35/rl35.schema";
import { BUTIR_BY_ID } from "./rl319.constants";

/** Periode: tahun (juknis RL 3.19), bulan, atau rentang ≤ 366 hari — aturan sama dengan RL 3.5. */
export const rl319QuerySchema = rl35QuerySchema;
export type Rl319Query = z.infer<typeof rl319QuerySchema>;

export const eksporRl319Schema = z.object({ format: z.enum(["xlsx", "pdf"]).default("xlsx") });

/**
 * Perubahan pemetaan cara bayar SIMGOS (0 = tidak tercatat). `tujuan` = ID baris RL 3.19,
 * "kecualikan" (tidak dilaporkan), atau "kosongkan" (kembali ke pemetaan bawaan).
 */
export const simpanPemetaanRl319Schema = z.strictObject({
  perubahan: z
    .array(
      z.strictObject({
        penjaminId: z.number().int().min(0).max(32767),
        tujuan: z.union([
          z.number().int().refine((n) => BUTIR_BY_ID.has(n), "Baris tidak ada di RL 3.19"),
          z.literal("kecualikan"),
          z.literal("kosongkan"),
        ]),
      }),
    )
    .min(1, "Tidak ada perubahan")
    .max(200)
    .refine((xs) => new Set(xs.map((x) => x.penjaminId)).size === xs.length, "Cara bayar ganda dalam satu permintaan"),
});
export type SimpanPemetaanRl319Input = z.infer<typeof simpanPemetaanRl319Schema>;
export type TujuanPetaRl319 = SimpanPemetaanRl319Input["perubahan"][number]["tujuan"];
