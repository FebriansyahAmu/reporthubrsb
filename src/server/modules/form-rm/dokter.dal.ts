import "server-only";
import { getSimgos } from "@/server/db/simgos.client";
import { SIMGOS_DB } from "@/server/db/simgos-databases";

export type DokterPenggunaRow = {
  ID: number;
  /** Nama lengkap bergelar (gelar depan + nama + gelar belakang). */
  NAMA: string | null;
  /** Nama tanpa gelar — kunci urut (agar "dr." tak mengelompokkan semua). */
  NAMA_POKOK: string | null;
  /** 1 bila dokter ini = akun SIMGOS pengguna login (`LOGIN = ?`). */
  SAYA: number | bigint | boolean;
};

/**
 * Dokter aktif (`master.dokter STATUS=1`) yang juga PENGGUNA SIMGOS aktif
 * (`aplikasi.pengguna STATUS=1`, ditaut lewat NIP) — sumber pilihan edukator
 * kategori Dokter di RM.21. READ-ONLY; hanya ID, nama, dan penanda "saya"
 * (kolom sandi/akun tak pernah dibaca). `loginSaya` null → tak ada yang "saya".
 */
export async function queryDokterPengguna(loginSaya: string | null): Promise<DokterPenggunaRow[]> {
  const M = SIMGOS_DB.MASTER;
  const A = SIMGOS_DB.APLIKASI;
  const sql = `
    SELECT dk.ID AS ID,
           (SELECT TRIM(CONCAT_WS(' ', NULLIF(pg.GELAR_DEPAN, ''), pg.NAMA, NULLIF(pg.GELAR_BELAKANG, '')))
              FROM ${M}.pegawai pg WHERE pg.NIP = dk.NIP LIMIT 1) AS NAMA,
           (SELECT pg.NAMA FROM ${M}.pegawai pg WHERE pg.NIP = dk.NIP LIMIT 1) AS NAMA_POKOK,
           EXISTS (SELECT 1 FROM ${A}.pengguna u
                    WHERE u.NIP = dk.NIP AND u.STATUS = 1 AND u.LOGIN = ?) AS SAYA
      FROM ${M}.dokter dk
     WHERE dk.STATUS = 1
       AND EXISTS (SELECT 1 FROM ${A}.pengguna u WHERE u.NIP = dk.NIP AND u.STATUS = 1)`;
  return getSimgos().$queryRawUnsafe<DokterPenggunaRow[]>(sql, loginSaya ?? null);
}
