import "server-only";
import { Prisma } from "@/generated/app/client";
import { NotFoundError } from "@/server/lib/errors";

/**
 * Antrean perubahan serentak. Semuanya harus perintah pertama di transaksi: snapshot-nya
 * baru terbentuk setelah antrean selesai, jadi yang belakangan melihat hasil yang duluan.
 */

/** Penambahan orang (impor, formulir) atau dokumen lepas, dan perubahan unit: agar pemeriksaan kembar tidak kecolongan. */
export async function antrekanPenambahan(tx: Prisma.TransactionClient): Promise<void> {
  await tx.$queryRaw`SELECT id FROM komkep_unit ORDER BY id FOR UPDATE`;
}

/** Perubahan atas satu orang: data, STR/SIP, dan pengurusannya. */
export async function kunciTenaga(tx: Prisma.TransactionClient, id: string): Promise<void> {
  const ada = await tx.$queryRaw<unknown[]>`SELECT id FROM komkep_tenaga WHERE id = ${id} AND dihapus_at IS NULL FOR UPDATE`;
  if (ada.length === 0) throw new NotFoundError("Orang ini tidak ada atau sudah dihapus.");
}

/** Perubahan atas satu dokumen yang berdiri sendiri. Ada tidaknya diperiksa pemanggil. */
export async function kunciDokumen(tx: Prisma.TransactionClient, id: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM komkep_dokumen WHERE id = ${id} FOR UPDATE`;
}

/**
 * Perubahan atas satu rapat beserta isi dan berkasnya. Mengembalikan tahunnya tanpa membentuk
 * snapshot, jadi masih boleh disusul `kunciProkerBilaAda`. Urutannya selalu rapat dulu.
 */
export async function kunciRapat(tx: Prisma.TransactionClient, id: string): Promise<number> {
  const ada = await tx.$queryRaw<{ tahun: number }[]>`SELECT YEAR(tanggal) AS tahun FROM komkep_rapat WHERE id = ${id} AND dihapus_at IS NULL FOR UPDATE`;
  if (ada.length === 0) throw new NotFoundError("Rapat ini tidak ada. Muat ulang halaman.");
  return Number(ada[0].tahun);
}

/** Rapat yang mengubah jadwal program kerja; tahunnya boleh belum punya program kerja. */
export async function kunciProkerBilaAda(tx: Prisma.TransactionClient, tahun: readonly number[]): Promise<void> {
  for (const t of [...new Set(tahun)].sort((a, b) => a - b)) await tx.$queryRaw`SELECT tahun FROM komkep_proker WHERE tahun = ${t} FOR UPDATE`;
}

/** Isi satu pelatihan, penghapusannya, dan penambahan pesertanya. */
export async function kunciPelatihan(tx: Prisma.TransactionClient, id: string): Promise<void> {
  const ada = await tx.$queryRaw<unknown[]>`SELECT id FROM komkep_pelatihan WHERE id = ${id} AND dihapus_at IS NULL FOR UPDATE`;
  if (ada.length === 0) throw new NotFoundError("Pelatihan ini tidak ada atau sudah dihapus. Muat ulang halaman.");
}

/** Beberapa peserta sekaligus, selalu urut ID supaya dua permintaan tidak saling menunggu. Ada tidaknya diperiksa pemanggil. */
export async function kunciPeserta(tx: Prisma.TransactionClient, id: readonly string[]): Promise<void> {
  await tx.$queryRaw`SELECT id FROM komkep_pelatihan_peserta WHERE id IN (${Prisma.join([...id])}) ORDER BY id FOR UPDATE`;
}

/** Semua perubahan atas satu program kerja: kegiatan, jadwal, pelaksanaan, dan berkasnya. */
export async function kunciProker(tx: Prisma.TransactionClient, tahun: number) {
  const ada = await tx.$queryRaw<unknown[]>`SELECT tahun FROM komkep_proker WHERE tahun = ${tahun} FOR UPDATE`;
  if (ada.length === 0) throw new NotFoundError(`Program kerja ${tahun} belum dibuat.`);
  return tx.komkepProker.findUniqueOrThrow({ where: { tahun } });
}
