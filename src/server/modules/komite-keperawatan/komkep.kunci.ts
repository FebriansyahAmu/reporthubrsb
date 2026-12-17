import "server-only";
import type { Prisma } from "@/generated/app/client";
import { NotFoundError } from "@/server/lib/errors";

/**
 * Antrean perubahan serentak. Keduanya harus perintah pertama di transaksi: snapshot-nya
 * baru terbentuk setelah antrean selesai, jadi yang belakangan melihat hasil yang duluan.
 */

/** Penambahan orang (impor, formulir) dan perubahan unit: agar pemeriksaan kembar tidak kecolongan. */
export async function antrekanPenambahan(tx: Prisma.TransactionClient): Promise<void> {
  await tx.$queryRaw`SELECT id FROM komkep_unit ORDER BY id FOR UPDATE`;
}

/** Perubahan atas satu orang: data, STR/SIP, dan pengurusannya. */
export async function kunciTenaga(tx: Prisma.TransactionClient, id: string): Promise<void> {
  const ada = await tx.$queryRaw<unknown[]>`SELECT id FROM komkep_tenaga WHERE id = ${id} AND dihapus_at IS NULL FOR UPDATE`;
  if (ada.length === 0) throw new NotFoundError("Orang ini tidak ada atau sudah dihapus.");
}
