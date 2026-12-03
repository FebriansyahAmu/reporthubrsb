import "server-only";
import { getSimgos } from "@/server/db/simgos.client";
import { SIMGOS_DB } from "@/server/db/simgos-databases";

/**
 * ⚠️⚠️ SATU-SATUNYA modul yang MENULIS ke SIMGOS. ⚠️⚠️
 *
 * Disetujui user (2026-07-28) untuk fitur "Sesuaikan Task": mengoreksi nilai
 * kolom `TANGGAL` pada baris `regonline.task_action_antrian`. Diperluas (2026-12)
 * untuk "Penyesuaian Task ID" bulk — menata ulang waktu task hilir (T3..T7)
 * antrean SELESAI yang TIDAK WAJAR agar realistis & berurut.
 *
 * Batasan tetap KETAT & aman:
 *   • HANYA `UPDATE` kolom `TANGGAL`. TIDAK ada INSERT / DELETE / DDL.
 *   • Selalu by PK (`ID`) + guard `TASK_ID` (defense-in-depth).
 *   • Semua nilai di-bind lewat `?` (anti-injeksi).
 *   • Setiap perubahan DIARSIPKAN dulu ke reporthub (antrean_task_snapshot*) →
 *     dapat dipulihkan persis (rollback). Lihat antrean.sesuai.service.ts.
 * Struktur SIMGOS TIDAK diubah (HIGH ALERT no schema change tetap dihormati).
 */

export type LatestTaskRow = { ID: string; TANGGAL: Date | string | null };

/** Baris task mentah (berikut PK) untuk satu tanggal kunjungan. */
export type TaskRowId = {
  ID: string;
  ANTRIAN: string;
  TASK_ID: number;
  TANGGAL: Date | string | null;
};

/** Baris task PALING BARU (TANGGAL terbesar) untuk (ANTRIAN, taskId). Read-only. */
export async function queryLatestTaskRow(
  antrian: string,
  taskId: number,
): Promise<LatestTaskRow | null> {
  const sql = `
    SELECT ID, TANGGAL
    FROM ${SIMGOS_DB.REGONLINE}.task_action_antrian
    WHERE ANTRIAN = ? AND TASK_ID = ?
    ORDER BY TANGGAL DESC
    LIMIT 1`;
  const rows = await getSimgos().$queryRawUnsafe<LatestTaskRow[]>(sql, antrian, taskId);
  return rows[0] ?? null;
}

/**
 * UPDATE nilai TANGGAL sebuah baris Task 5 (by PK). Mengembalikan jumlah baris
 * terpengaruh. `mysqlDatetime` = "YYYY-MM-DD HH:MM:SS" (di-bind sbg string agar
 * MySQL menyimpannya apa adanya, tanpa konversi timezone).
 */
export async function updateTask5Tanggal(id: string, mysqlDatetime: string): Promise<number> {
  const sql = `
    UPDATE ${SIMGOS_DB.REGONLINE}.task_action_antrian
    SET TANGGAL = ?
    WHERE ID = ? AND TASK_ID = 5`;
  return getSimgos().$executeRawUnsafe(sql, mysqlDatetime, id);
}

/**
 * Semua baris task (TASK_ID 1..7, berikut PK `ID`) untuk antrean pada satu
 * tanggal kunjungan. Read-only. Dipakai perencanaan & penerapan penyesuaian
 * (mengembalikan ID agar UPDATE bisa by PK, termasuk baris retry/duplikat).
 */
export async function queryTaskRowsForDate(tanggal: string): Promise<TaskRowId[]> {
  const sql = `
    SELECT t.ID, t.ANTRIAN, t.TASK_ID, t.TANGGAL
    FROM ${SIMGOS_DB.REGONLINE}.task_action_antrian t
    JOIN ${SIMGOS_DB.REGONLINE}.reservasi r ON r.ID = t.ANTRIAN
    WHERE r.TANGGALKUNJUNGAN = ?
      AND t.TASK_ID BETWEEN 1 AND 7
    ORDER BY t.ANTRIAN, t.TASK_ID, t.TANGGAL`;
  return getSimgos().$queryRawUnsafe<TaskRowId[]>(sql, tanggal);
}

/**
 * UPDATE nilai TANGGAL satu baris task (by PK) dengan guard TASK_ID. `mysqlDatetime`
 * = "YYYY-MM-DD HH:MM:SS" (di-bind sbg string → disimpan apa adanya, tanpa geser
 * zona). `expectedLama` (opsional) = nilai TANGGAL yang diharapkan saat ini
 * ("YYYY-MM-DD HH:MM:SS"); bila diberikan, update dibatasi ke baris yang masih
 * bernilai itu (concurrency guard — tak menimpa perubahan lain). Mengembalikan
 * jumlah baris terpengaruh (0 bila nilai sudah berubah).
 */
export async function updateTaskTanggalById(
  id: string,
  taskId: number,
  mysqlDatetime: string,
  expectedLama?: string,
): Promise<number> {
  if (expectedLama != null) {
    const sql = `
      UPDATE ${SIMGOS_DB.REGONLINE}.task_action_antrian
      SET TANGGAL = ?
      WHERE ID = ? AND TASK_ID = ? AND TANGGAL = ?`;
    return getSimgos().$executeRawUnsafe(sql, mysqlDatetime, id, taskId, expectedLama);
  }
  const sql = `
    UPDATE ${SIMGOS_DB.REGONLINE}.task_action_antrian
    SET TANGGAL = ?
    WHERE ID = ? AND TASK_ID = ?`;
  return getSimgos().$executeRawUnsafe(sql, mysqlDatetime, id, taskId);
}
