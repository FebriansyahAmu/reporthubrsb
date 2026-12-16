import "server-only";
import { getSimgos } from "@/server/db/simgos.client";
import { SIMGOS_DB } from "@/server/db/simgos-databases";
import { JENIS_TINDAKAN_LAB, JK_LABORATORIUM } from "./rl38.constants";
import type { BarisHasil, BarisTindakan, BarisPerTes, TindakanLab } from "./rl38.types";

/** Pembacaan SIMGOS untuk RL 3.8 — HANYA SELECT. */

const PEND = SIMGOS_DB.PENDAFTARAN;
const MASTER = SIMGOS_DB.MASTER;
const LAYANAN = SIMGOS_DB.LAYANAN;

/** Batas waktu eksekusi di server DB (MySQL 8) — laporan tak boleh menyandera koneksi. */
const CAP = "/*+ MAX_EXECUTION_TIME(15000) */";

type Num = number | bigint | null;
const num = (x: Num) => Number(x ?? 0);

/**
 * Tindakan lab pada periode: filter status SP `LaporanRL38Revisi` (tindakan 1,
 * kunjungan & pendaftaran ≠ 0). `FORCE INDEX (TANGGAL)`: biaya sebanding periode.
 */
const TINDAKAN = `
    FROM ${LAYANAN}.tindakan_medis tm FORCE INDEX (TANGGAL)
    JOIN ${MASTER}.tindakan t ON t.ID = tm.TINDAKAN AND t.JENIS = ${JENIS_TINDAKAN_LAB}
    JOIN ${PEND}.kunjungan pk ON pk.NOMOR = tm.KUNJUNGAN AND pk.\`STATUS\` != 0
    JOIN ${MASTER}.ruangan r ON r.ID = pk.RUANGAN
    JOIN ${PEND}.pendaftaran pd ON pd.NOMOR = pk.NOPEN AND pd.\`STATUS\` != 0
    JOIN ${MASTER}.pasien p ON p.NORM = pd.NORM`;
const HASIL = `JOIN ${LAYANAN}.hasil_lab h ON h.TINDAKAN_MEDIS = tm.ID AND h.\`STATUS\` = 1`;
const SYARAT = "tm.TANGGAL BETWEEN ? AND ? AND tm.`STATUS` = 1";
const DI_LAB = `r.JENIS_KUNJUNGAN = ${JK_LABORATORIUM}`;

/**
 * Cacah per tindakan × ruang lab/bukan × jenis kelamin. Tindakan di luar ruang
 * lab (IGD/bangsal) tak pernah punya hasil dan ±89% kembar dengan catatan ruang
 * lab → hanya dicacah untuk keterangan, tidak dilaporkan.
 */
export async function queryCacahTindakan(dari: string, sampai: string): Promise<BarisTindakan[]> {
  const sql = `
    SELECT ${CAP} x.tindakan, x.lab, x.lk, COUNT(*) AS n, SUM(x.lab = 1 AND x.berhasil = 0) AS tanpaHasil
    FROM (
      SELECT tm.TINDAKAN AS tindakan, ${DI_LAB} AS lab, p.JENIS_KELAMIN = 1 AS lk,
             EXISTS (SELECT 1 FROM ${LAYANAN}.hasil_lab h WHERE h.TINDAKAN_MEDIS = tm.ID AND h.\`STATUS\` = 1) AS berhasil
      ${TINDAKAN}
      WHERE ${SYARAT}
    ) x
    GROUP BY x.tindakan, x.lab, x.lk`;
  type Row = { tindakan: Num; lab: Num; lk: Num; n: Num; tanpaHasil: Num };
  const rows = await getSimgos().$queryRawUnsafe<Row[]>(sql, dari, sampai);
  return rows.map((b) => ({
    tindakan: num(b.tindakan),
    diLab: num(b.lab) === 1,
    lk: num(b.lk) === 1,
    n: num(b.n),
    tanpaHasil: num(b.tanpaHasil),
  }));
}

/** Nilai hasil unik (teks) per parameter × jenis kelamin, hanya ruang lab. Tanpa identitas pasien. */
export async function queryHasilUnik(dari: string, sampai: string, parameter: readonly number[]): Promise<BarisHasil[]> {
  if (parameter.length === 0) return [];
  const sql = `
    SELECT ${CAP} x.parameter, x.lk, x.hasil, COUNT(*) AS n
    FROM (
      SELECT h.PARAMETER_TINDAKAN AS parameter, p.JENIS_KELAMIN = 1 AS lk, TRIM(h.HASIL) AS hasil
      ${TINDAKAN}
      ${HASIL}
      WHERE ${SYARAT} AND ${DI_LAB} AND h.PARAMETER_TINDAKAN IN (${parameter.map(() => "?").join(", ")})
    ) x
    GROUP BY x.parameter, x.lk, x.hasil`;
  type Row = { parameter: Num; lk: Num; hasil: string | null; n: Num };
  const rows = await getSimgos().$queryRawUnsafe<Row[]>(sql, dari, sampai, ...parameter);
  return rows.map((b) => ({ parameter: num(b.parameter), lk: num(b.lk) === 1, hasil: b.hasil ?? "", n: num(b.n) }));
}

/**
 * Hasil Widal & HIV per pemeriksaan, hanya ruang lab: Positif/Negatif
 * disimpulkan per tindakan. Saringan `tindakan` memangkas join (±5× lebih cepat). Tanpa identitas pasien.
 */
export async function queryHasilPerTes(
  dari: string,
  sampai: string,
  tindakan: readonly number[],
  parameter: readonly number[],
): Promise<BarisPerTes[]> {
  if (parameter.length === 0) return [];
  const sql = `
    SELECT ${CAP} tm.ID AS id, h.PARAMETER_TINDAKAN AS parameter, p.JENIS_KELAMIN = 1 AS lk, TRIM(h.HASIL) AS hasil,
           h.NILAI_NORMAL AS rujukan
    ${TINDAKAN}
    ${HASIL}
    WHERE ${SYARAT} AND ${DI_LAB} AND tm.TINDAKAN IN (${tindakan.map(() => "?").join(", ")})
      AND h.PARAMETER_TINDAKAN IN (${parameter.map(() => "?").join(", ")})`;
  type Row = { id: Num | string; parameter: Num; lk: Num; hasil: string | null; rujukan: string | null };
  const rows = await getSimgos().$queryRawUnsafe<Row[]>(sql, dari, sampai, ...tindakan, ...parameter);
  return rows.map((b) => ({
    id: String(b.id),
    parameter: num(b.parameter),
    lk: num(b.lk) === 1,
    hasil: b.hasil ?? "",
    rujukan: b.rujukan ?? "",
  }));
}

export type LokasiHasil = { parameter: number; hasil: string; kunjungan: string; waktu: string };

/** Lokasi (nomor kunjungan lab + waktu) nilai yang perlu diperiksa — tanpa nama/No. RM. */
export async function queryLokasiHasil(
  dari: string,
  sampai: string,
  nilai: readonly { parameter: number; hasil: string }[],
  batas: number,
): Promise<LokasiHasil[]> {
  if (nilai.length === 0) return [];
  const sql = `
    SELECT ${CAP} h.PARAMETER_TINDAKAN AS parameter, TRIM(h.HASIL) AS hasil, tm.KUNJUNGAN AS kunjungan,
           DATE_FORMAT(tm.TANGGAL, '%Y-%m-%d %H:%i') AS waktu
    ${TINDAKAN}
    ${HASIL}
    WHERE ${SYARAT} AND ${DI_LAB}
      AND (${nilai.map(() => "(h.PARAMETER_TINDAKAN = ? AND TRIM(h.HASIL) = ?)").join(" OR ")})
    ORDER BY tm.TANGGAL DESC
    LIMIT ${Math.trunc(batas)}`;
  type Row = { parameter: Num; hasil: string; kunjungan: string; waktu: string };
  const rows = await getSimgos().$queryRawUnsafe<Row[]>(sql, dari, sampai, ...nilai.flatMap((n) => [n.parameter, n.hasil]));
  return rows.map((b) => ({
    parameter: num(b.parameter),
    hasil: b.hasil,
    kunjungan: String(b.kunjungan).trim(),
    waktu: String(b.waktu),
  }));
}

/** Tindakan laboratorium master (termasuk nonaktif) + parameter hasil aktif yang bernama. */
export async function queryTindakanLab(): Promise<TindakanLab[]> {
  const sql = `
    SELECT ${CAP} t.ID AS id, TRIM(t.NAMA) AS nama, t.STATUS AS status, pt.ID AS pid, TRIM(pt.PARAMETER) AS pnama
    FROM ${MASTER}.tindakan t
    LEFT JOIN ${MASTER}.parameter_tindakan_lab pt ON pt.TINDAKAN = t.ID AND pt.STATUS = 1 AND TRIM(pt.PARAMETER) <> ''
    WHERE t.JENIS = ${JENIS_TINDAKAN_LAB}
    ORDER BY t.NAMA, t.ID, pt.INDEKS, pt.ID`;
  type Row = { id: Num; nama: string | null; status: Num; pid: Num; pnama: string | null };
  const rows = await getSimgos().$queryRawUnsafe<Row[]>(sql);
  const out = new Map<number, TindakanLab>();
  for (const b of rows) {
    const id = num(b.id);
    const t = out.get(id) ?? { id, nama: b.nama ?? "", aktif: num(b.status) === 1, parameter: [] };
    if (b.pid != null) t.parameter.push({ id: num(b.pid), nama: b.pnama ?? "" });
    out.set(id, t);
  }
  return [...out.values()];
}
