import "server-only";
import { getSimgos } from "@/server/db/simgos.client";
import { SIMGOS_DB } from "@/server/db/simgos-databases";
import { JK_LAB, JK_RADIOLOGI, JK_RAWAT_INAP } from "./rl319.constants";
import type { AgregatInap, AgregatJalan, PenjaminRow } from "./rl319.types";

/** Akses SIMGOS (READ-ONLY, hanya SELECT) untuk RL 3.19. Hanya batas periode yang berubah, dan selalu di-bind. */

const PEND = SIMGOS_DB.PENDAFTARAN;
const MASTER = SIMGOS_DB.MASTER;

/** Batas waktu eksekusi di server DB (MySQL 8) — laporan tak boleh menyandera koneksi. */
const CAP = "/*+ MAX_EXECUTION_TIME(20000) */";

type Num = bigint | number | null;
const angka = (n: Num) => Number(n ?? 0);

/** Satu cara bayar per pendaftaran: yang terakhir dicatat (sama dengan laporan pendapatan). SP menghitung pasien bercara bayar ganda dua kali. */
const penjamin = (nopen: string) => `
             COALESCE((SELECT pj.JENIS FROM ${PEND}.penjamin pj WHERE pj.NOPEN = ${nopen} ORDER BY pj.ID DESC LIMIT 1), 0) AS penjamin,
             (SELECT COUNT(*) FROM ${PEND}.penjamin pj WHERE pj.NOPEN = ${nopen}) > 1 AS ganda`;

/** Pendaftaran punya kunjungan (tidak batal) di ruang berjenis `jk`. */
const adaKunjungan = (nopen: string, jk: number) => `
             EXISTS (SELECT 1 FROM ${PEND}.kunjungan kx JOIN ${MASTER}.ruangan rx ON rx.ID = kx.RUANGAN AND rx.JENIS_KUNJUNGAN = ${jk}
                     WHERE kx.NOPEN = ${nopen} AND kx.\`STATUS\` IN (1, 2))`;

/**
 * Pasien kemudian dirawat inap: kunjungan rawat inap pada pendaftaran yang sama, pendaftaran
 * rawat inap yang ditautkan SIMGOS ke pendaftaran ini, atau rawat inap yang didaftarkan sampai
 * 24 jam setelah keluar. SP (`master.getNopenIRNA`) menghitung 24 jam sejak MENDAFTAR, sehingga
 * pasien yang lebih dari sehari di IGD terhitung dua kali.
 */
const LANJUT_RAWAT_INAP = `(${adaKunjungan("v.nopen", JK_RAWAT_INAP)}
             OR EXISTS (
                     SELECT 1 FROM ${PEND}.pendaftaran pr
                     JOIN ${PEND}.tujuan_pasien tr ON tr.NOPEN = pr.NOMOR
                     JOIN ${MASTER}.ruangan rr ON rr.ID = tr.RUANGAN AND rr.JENIS_KUNJUNGAN = ${JK_RAWAT_INAP}
                     WHERE pr.NORM = v.norm AND pr.\`STATUS\` IN (1, 2)
                       AND (tr.PENDAFTARAN_MASUK_NOMOR = v.nopen OR (pr.TANGGAL > v.daftar AND pr.TANGGAL <= v.keluar + INTERVAL 1 DAY))
                       AND EXISTS (SELECT 1 FROM ${PEND}.kunjungan kr WHERE kr.NOPEN = pr.NOMOR AND kr.RUANGAN = tr.RUANGAN AND kr.\`STATUS\` IN (1, 2))))`;

/**
 * Pasien yang datang ke poliklinik, IGD, laboratorium, radiologi, atau unit lain selain rawat
 * inap: satu per pendaftaran, dari kunjungan di ruang tujuannya (SP: `tp.RUANGAN = tk.RUANGAN`).
 * Konsul dan pemeriksaan penunjang pada pendaftaran yang sama tidak menambah pasien.
 */
export async function queryJalan(dari: string, sebelum: string): Promise<AgregatJalan[]> {
  const sql = `
    SELECT ${CAP} x.penjamin, x.ruangan, r.DESKRIPSI AS nama, r.JENIS_KUNJUNGAN AS jenis, x.bulan, x.lanjut,
           COUNT(*) AS n, SUM(x.lab) AS lab, SUM(x.rad) AS rad, SUM(x.ganda) AS ganda
    FROM (
      SELECT v.ruangan, v.bulan,${penjamin("v.nopen")},
             ${LANJUT_RAWAT_INAP} AS lanjut,${adaKunjungan("v.nopen", JK_LAB)} AS lab,${adaKunjungan("v.nopen", JK_RADIOLOGI)} AS rad
      FROM (
        SELECT pd.NOMOR AS nopen, pd.NORM AS norm, pd.TANGGAL AS daftar, tk.RUANGAN AS ruangan,
               DATE_FORMAT(MIN(tk.MASUK), '%Y-%m') AS bulan, GREATEST(pd.TANGGAL, MAX(COALESCE(tk.KELUAR, pd.TANGGAL))) AS keluar
        FROM ${PEND}.kunjungan tk FORCE INDEX (MASUK)
        JOIN ${MASTER}.ruangan jkr ON jkr.ID = tk.RUANGAN AND jkr.JENIS = 5 AND jkr.JENIS_KUNJUNGAN <> ${JK_RAWAT_INAP}
        JOIN ${PEND}.tujuan_pasien tp ON tp.NOPEN = tk.NOPEN AND tp.RUANGAN = tk.RUANGAN
        JOIN ${PEND}.pendaftaran pd ON pd.NOMOR = tk.NOPEN AND pd.\`STATUS\` IN (1, 2)
        WHERE tk.MASUK >= ? AND tk.MASUK < ? AND tk.\`STATUS\` IN (1, 2)
        GROUP BY pd.NOMOR, tk.RUANGAN
      ) v
    ) x
    JOIN ${MASTER}.ruangan r ON r.ID = x.ruangan
    GROUP BY x.penjamin, x.ruangan, r.DESKRIPSI, r.JENIS_KUNJUNGAN, x.bulan, x.lanjut`;
  type Row = { penjamin: Num; ruangan: string; nama: string | null; jenis: Num; bulan: string; lanjut: Num; n: Num; lab: Num; rad: Num; ganda: Num };
  const rows = await getSimgos().$queryRawUnsafe<Row[]>(sql, `${dari} 00:00:00`, `${sebelum} 00:00:00`);
  return rows.map((r) => ({
    penjamin: angka(r.penjamin),
    ruangan: String(r.ruangan).trim(),
    nama: (r.nama ?? "").trim(),
    jenis: angka(r.jenis),
    bulan: String(r.bulan),
    lanjut: angka(r.lanjut) === 1,
    n: angka(r.n),
    lab: angka(r.lab),
    rad: angka(r.rad),
    ganda: angka(r.ganda),
  }));
}

/**
 * Pasien rawat inap yang keluar (hidup atau mati) pada periode, satu per pendaftaran, di ruang
 * terakhirnya. Lama dirawat = tanggal keluar dikurangi tanggal masuk rawat inap pertama, jadi
 * perawatan sebelum pindah ruang ikut dihitung. Keluar dikenali dari kunjungannya, seperti
 * RL 1.2/3.1, bukan dari `layanan.pasien_pulang` (SP) yang bisa tidak diisi.
 */
export async function queryInap(dari: string, sebelum: string): Promise<AgregatInap[]> {
  const kunjunganInap = (alias: string, ruang: string) =>
    `${PEND}.kunjungan ${alias} JOIN ${MASTER}.ruangan ${ruang} ON ${ruang}.ID = ${alias}.RUANGAN AND ${ruang}.JENIS_KUNJUNGAN = ${JK_RAWAT_INAP}`;
  const sql = `
    SELECT ${CAP} x.penjamin, x.ruangan, x.nama, x.bulan, COUNT(*) AS keluar, SUM(x.lama) AS lama, SUM(x.ganda) AS ganda
    FROM (
      SELECT pk.RUANGAN AS ruangan, r.DESKRIPSI AS nama, DATE_FORMAT(pk.KELUAR, '%Y-%m') AS bulan,${penjamin("pk.NOPEN")},
             GREATEST(0, DATEDIFF(pk.KELUAR, (
               SELECT MIN(ka.MASUK) FROM ${kunjunganInap("ka", "ra")} WHERE ka.NOPEN = pk.NOPEN AND ka.\`STATUS\` IN (1, 2)
             ))) AS lama
      FROM ${PEND}.kunjungan pk FORCE INDEX (KELUAR)
      JOIN ${MASTER}.ruangan r ON r.ID = pk.RUANGAN AND r.JENIS = 5 AND r.JENIS_KUNJUNGAN = ${JK_RAWAT_INAP}
      JOIN ${PEND}.pendaftaran pp ON pp.NOMOR = pk.NOPEN AND pp.\`STATUS\` IN (1, 2)
      WHERE pk.KELUAR >= ? AND pk.KELUAR < ? AND pk.\`STATUS\` IN (1, 2)
        AND NOT EXISTS (
          SELECT 1 FROM ${kunjunganInap("kb", "rb")}
          WHERE kb.NOPEN = pk.NOPEN AND kb.\`STATUS\` IN (1, 2)
            AND (kb.MASUK > pk.MASUK OR (kb.MASUK = pk.MASUK AND kb.NOMOR > pk.NOMOR))
        )
    ) x
    GROUP BY x.penjamin, x.ruangan, x.nama, x.bulan`;
  type Row = { penjamin: Num; ruangan: string; nama: string | null; bulan: string; keluar: Num; lama: Num; ganda: Num };
  const rows = await getSimgos().$queryRawUnsafe<Row[]>(sql, `${dari} 00:00:00`, `${sebelum} 00:00:00`);
  return rows.map((r) => ({
    penjamin: angka(r.penjamin),
    ruangan: String(r.ruangan).trim(),
    nama: (r.nama ?? "").trim(),
    bulan: String(r.bulan),
    keluar: angka(r.keluar),
    lama: angka(r.lama),
    ganda: angka(r.ganda),
  }));
}

/** Cara bayar SIMGOS (`master.referensi` JENIS 10), termasuk yang nonaktif. */
export async function queryPenjamin(): Promise<PenjaminRow[]> {
  const sql = `SELECT ID AS id, DESKRIPSI AS nama, STATUS AS status FROM ${MASTER}.referensi WHERE JENIS = 10 ORDER BY ID`;
  const rows = await getSimgos().$queryRawUnsafe<{ id: Num; nama: string | null; status: Num }[]>(sql);
  return rows.map((r) => ({ id: angka(r.id), nama: (r.nama ?? "").trim() || `Cara bayar ${angka(r.id)}`, aktif: angka(r.status) === 1 }));
}
