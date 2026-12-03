import { z } from "zod";

/** Penyesuaian Task ID bulk per tanggal: pratinjau (tanpa tulis) / terapkan. */
export const sesuaiBulkSchema = z.object({
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "format tanggal harus YYYY-MM-DD"),
  mode: z.enum(["pratinjau", "terapkan"]),
});
export type SesuaiBulkInput = z.infer<typeof sesuaiBulkSchema>;

/** Pulihkan (rollback) satu sesi penyesuaian. */
export const pulihkanSchema = z.object({
  snapshotId: z.string().trim().min(1).max(40),
});
export type PulihkanInput = z.infer<typeof pulihkanSchema>;

/** Filter daftar riwayat snapshot (opsional per tanggal). */
export const snapshotQuerySchema = z.object({
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});
export type SnapshotQuery = z.infer<typeof snapshotQuerySchema>;
