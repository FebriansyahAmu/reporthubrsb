import "server-only";
import { getAppDb } from "@/server/db/app.client";
import { rapikanDaftarDokter, type DaftarDokterEdukator } from "@/features/form-rm/edukator-dokter";
import { queryDokterPengguna } from "./dokter.dal";

/**
 * Daftar dokter untuk pilihan edukator RM.21 (dokter aktif yang juga pengguna
 * SIMGOS aktif). Penanda `saya` dari akun login → `users.simgos_login`.
 * Galat SIMGOS dilempar apa adanya; klien jatuh ke isian manual.
 */
export async function daftarDokterEdukator(userId: string): Promise<DaftarDokterEdukator> {
  const user = await getAppDb().user.findUnique({ where: { id: userId }, select: { simgosLogin: true } });
  const rows = await queryDokterPengguna(user?.simgosLogin?.trim() || null);
  return {
    dokter: rapikanDaftarDokter(
      rows.map((r) => ({ id: Number(r.ID), nama: r.NAMA, namaPokok: r.NAMA_POKOK, saya: Number(r.SAYA) === 1 })),
    ),
  };
}
