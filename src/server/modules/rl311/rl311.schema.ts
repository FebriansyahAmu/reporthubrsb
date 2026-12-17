import { z } from "zod";
import { rl35QuerySchema } from "@/server/modules/rl35/rl35.schema";
import { BUTIR_BY_ID, POLA_KODE } from "./rl311.constants";

const SUMBER_PETA = ["tindakan", "diagnosa"] as const;

/** Periode: tahun (bawaan juknis), bulan, atau rentang ≤ 366 hari — aturan sama dengan RL 3.5. */
export const rl311QuerySchema = rl35QuerySchema;
export type Rl311Query = z.infer<typeof rl311QuerySchema>;

/** `baris` hanya untuk Excel: bawaannya tanpa baris bernilai 0. PDF selalu memuat formulir lengkap. */
export const eksporRl311Schema = z.object({
  format: z.enum(["xlsx", "pdf"]).default("xlsx"),
  baris: z.enum(["terisi", "semua"]).default("terisi"),
});

/**
 * Perubahan pemetaan satu tindakan (ID SIMGOS) atau satu kode diagnosa ICD-10.
 * `tujuan` = nomor baris RL 3.11, "kecualikan" (tidak dilaporkan), atau
 * "kosongkan" (kembali ke pemetaan bawaan).
 */
export const simpanPemetaanRl311Schema = z.strictObject({
  perubahan: z
    .array(
      z
        .strictObject({
          sumber: z.enum(SUMBER_PETA),
          kode: z.string().trim().toUpperCase().max(10),
          tujuan: z.union([
            z.number().int().refine((n) => BUTIR_BY_ID.has(n), "Baris tidak ada di RL 3.11"),
            z.literal("kecualikan"),
            z.literal("kosongkan"),
          ]),
        })
        .refine((p) => POLA_KODE[p.sumber].test(p.kode), { message: "Kode tidak valid", path: ["kode"] }),
    )
    .min(1, "Tidak ada perubahan")
    .max(200)
    .refine((xs) => new Set(xs.map((x) => `${x.sumber}:${x.kode}`)).size === xs.length, "Kode ganda dalam satu permintaan"),
});

export type SimpanPemetaanRl311Input = z.infer<typeof simpanPemetaanRl311Schema>;
export type TujuanPetaRl311 = SimpanPemetaanRl311Input["perubahan"][number]["tujuan"];
