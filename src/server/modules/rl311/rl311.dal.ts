import "server-only";
import { getSimgos } from "@/server/db/simgos.client";
import { SIMGOS_DB } from "@/server/db/simgos-databases";
import { diagnosaSumberSql } from "@/server/lib/diagnosa-sumber";
import { JENIS_TINDAKAN_GIGI, RUANG_GIGI_POLA } from "./rl311.constants";
import type { CatatanDiagnosa, CatatanTindakan, TindakanMaster } from "./rl311.types";

/**
 * Pembacaan SIMGOS untuk RL 3.11 — HANYA SELECT. Semua kueri berangkat dari
 * kunjungan ruang gigi (indeks RUANGAN, ±300 kunjungan setahun) lalu ke
 * tindakan/diagnosanya, jadi murah untuk periode setahun penuh.
 */

const PEND = SIMGOS_DB.PENDAFTARAN;
const MASTER = SIMGOS_DB.MASTER;
const LAYANAN = SIMGOS_DB.LAYANAN;
const MED = SIMGOS_DB.MEDICALRECORD;

const CAP = "/*+ MAX_EXECUTION_TIME(15000) */";

type Num = number | bigint | null;
const num = (x: Num) => Number(x ?? 0);
const tanya = (xs: readonly unknown[]) => xs.map(() => "?").join(", ");

/**
 * Kunjungan ruang gigi yang tidak dibatalkan, begitu pula pendaftarannya (filter SP RL SIMGOS).
 * `join` = JOIN tambahan dari tabel konstan; parameter `?` ruang ada di klausa WHERE.
 */
const dariKunjunganGigi = (ruang: readonly string[], join = "") => `
    FROM ${PEND}.kunjungan pk
    JOIN ${PEND}.pendaftaran pd ON pd.NOMOR = pk.NOPEN AND pd.\`STATUS\` != 0
    ${join}
    WHERE pk.RUANGAN IN (${tanya(ruang)}) AND pk.\`STATUS\` != 0`;

/** Ruang Poliklinik Gigi dan Mulut (termasuk yang sudah tidak aktif, untuk periode lampau). */
export async function queryRuangGigi(): Promise<{ id: string; nama: string }[]> {
  const sql = `
    SELECT ${CAP} r.ID AS id, TRIM(r.DESKRIPSI) AS nama
    FROM ${MASTER}.ruangan r
    WHERE r.JENIS_KUNJUNGAN = 1 AND r.JENIS = 5 AND UPPER(r.DESKRIPSI) REGEXP ?
    ORDER BY r.DESKRIPSI`;
  const rows = await getSimgos().$queryRawUnsafe<{ id: string; nama: string | null }[]>(sql, RUANG_GIGI_POLA);
  return rows.map((r) => ({ id: String(r.id).trim(), nama: r.nama ?? String(r.id) }));
}

/** Tindakan aktif yang dicatat di ruang gigi pada periode (tanggal tindakan). */
export async function queryTindakanGigi(dari: string, sampai: string, ruang: readonly string[]): Promise<CatatanTindakan[]> {
  if (ruang.length === 0) return [];
  const sql = `
    SELECT ${CAP} pk.NOPEN AS nopen, tm.TINDAKAN AS tindakan, DATE_FORMAT(tm.TANGGAL, '%Y-%m') AS bulan
    ${dariKunjunganGigi(ruang, `JOIN ${LAYANAN}.tindakan_medis tm ON tm.KUNJUNGAN = pk.NOMOR AND tm.\`STATUS\` = 1`)}
      AND tm.TANGGAL BETWEEN ? AND ?`;
  type Row = { nopen: string; tindakan: Num; bulan: string };
  const rows = await getSimgos().$queryRawUnsafe<Row[]>(sql, ...ruang, dari, sampai);
  return rows.map((r) => ({ nopen: String(r.nopen).trim(), tindakan: num(r.tindakan), bulan: String(r.bulan) }));
}

/**
 * Kode diagnosa kunjungan ruang gigi yang MASUK pada periode — satu baris per
 * kunjungan × kode. Sumber diagnosa sama dengan RL 4.1/5.1 (klinis, atau grouper bila tanpa klinis).
 */
export async function queryDiagnosaGigi(dari: string, sampai: string, ruang: readonly string[]): Promise<CatatanDiagnosa[]> {
  if (ruang.length === 0) return [];
  const sql = `
    SELECT ${CAP} pk.NOPEN AS nopen, UPPER(TRIM(md.KODE)) AS kode, DATE_FORMAT(MIN(pk.MASUK), '%Y-%m') AS bulan
    ${dariKunjunganGigi(
      ruang,
      `JOIN ${MED}.diagnosa md ON md.NOPEN = pk.NOPEN AND md.\`STATUS\` = 1 AND md.KODE IS NOT NULL AND TRIM(md.KODE) <> ''
         AND ${diagnosaSumberSql("md", MED)}`,
    )}
      AND pk.MASUK BETWEEN ? AND ?
    GROUP BY pk.NOPEN, UPPER(TRIM(md.KODE))`;
  type Row = { nopen: string; kode: string; bulan: string };
  const rows = await getSimgos().$queryRawUnsafe<Row[]>(sql, ...ruang, dari, sampai);
  return rows.map((r) => ({ nopen: String(r.nopen).trim(), kode: String(r.kode), bulan: String(r.bulan) }));
}

/** Kunjungan (NOPEN) poliklinik gigi yang MASUK pada periode. */
export async function queryKunjunganGigi(dari: string, sampai: string, ruang: readonly string[]): Promise<number> {
  if (ruang.length === 0) return 0;
  const sql = `SELECT ${CAP} COUNT(DISTINCT pk.NOPEN) AS n ${dariKunjunganGigi(ruang)} AND pk.MASUK BETWEEN ? AND ?`;
  const rows = await getSimgos().$queryRawUnsafe<{ n: Num }[]>(sql, ...ruang, dari, sampai);
  return num(rows[0]?.n ?? 0);
}

/** Tindakan tertentu yang dicatat di luar ruang gigi pada periode (tidak dihitung, hanya keterangan). */
export async function queryTindakanLuar(
  dari: string,
  sampai: string,
  ruang: readonly string[],
  tindakan: readonly number[],
): Promise<Map<number, number>> {
  if (tindakan.length === 0) return new Map();
  const bukanGigi = ruang.length > 0 ? `AND pk.RUANGAN NOT IN (${tanya(ruang)})` : "";
  const sql = `
    SELECT ${CAP} tm.TINDAKAN AS tindakan, COUNT(*) AS n
    FROM ${LAYANAN}.tindakan_medis tm
    JOIN ${PEND}.kunjungan pk ON pk.NOMOR = tm.KUNJUNGAN AND pk.\`STATUS\` != 0 ${bukanGigi}
    JOIN ${PEND}.pendaftaran pd ON pd.NOMOR = pk.NOPEN AND pd.\`STATUS\` != 0
    WHERE tm.TINDAKAN IN (${tanya(tindakan)}) AND tm.\`STATUS\` = 1 AND tm.TANGGAL BETWEEN ? AND ?
    GROUP BY tm.TINDAKAN`;
  const rows = await getSimgos().$queryRawUnsafe<{ tindakan: Num; n: Num }[]>(sql, ...ruang, ...tindakan, dari, sampai);
  return new Map(rows.map((r) => [num(r.tindakan), num(r.n)]));
}

/** Tindakan kedokteran gigi master (termasuk nonaktif) ditambah tindakan lain yang diminta. */
export async function queryTindakanMaster(tambahan: readonly number[]): Promise<TindakanMaster[]> {
  const lain = tambahan.length > 0 ? `OR t.ID IN (${tanya(tambahan)})` : "";
  const sql = `
    SELECT ${CAP} t.ID AS id, TRIM(t.NAMA) AS nama, t.JENIS AS jenis, t.\`STATUS\` AS status
    FROM ${MASTER}.tindakan t
    WHERE t.JENIS = ${JENIS_TINDAKAN_GIGI} ${lain}`;
  type Row = { id: Num; nama: string | null; jenis: Num; status: Num };
  const rows = await getSimgos().$queryRawUnsafe<Row[]>(sql, ...tambahan);
  return rows.map((r) => ({ id: num(r.id), nama: (r.nama ?? "").replace(/\s+/g, " ") || `Tindakan ${num(r.id)}`, jenis: num(r.jenis), aktif: num(r.status) === 1 }));
}
