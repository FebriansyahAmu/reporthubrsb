import "server-only";
import { getSimgos } from "@/server/db/simgos.client";
import { SIMGOS_DB } from "@/server/db/simgos-databases";
import { JK_IGD, JK_RAWAT_INAP } from "./ppra.constants";
import type { BarisKode, ItemResep, KunjunganInap, ObatSimgos } from "./ppra.types";

/**
 * Akses SIMGOS (READ-ONLY, hanya SELECT) untuk laporan PPRA. Semua nilai di-bind; yang di-inline
 * hanya nama tabel dan konstanta dari kode.
 */

const LAY = SIMGOS_DB.LAYANAN;
const PEND = SIMGOS_DB.PENDAFTARAN;
const MASTER = SIMGOS_DB.MASTER;
const INV = SIMGOS_DB.INVENTORY;
const MR = SIMGOS_DB.MEDICALRECORD;

/** Batas waktu eksekusi di server DB (MySQL 8): laporan tak boleh menyandera koneksi. */
const CAP = "/*+ MAX_EXECUTION_TIME(20000) */";
const WAKTU = "'%Y-%m-%d %H:%i'";
/** Kategori "Obat" SIMGOS (`inventory.kategori` 101…): tanpa alkes, gas medik, dan ATK. */
const KATEGORI_OBAT = "101%";
/** Jenis referensi "Rute Pemberian Obat". */
const REF_RUTE = 217;

type Num = bigint | number | string | null;
const angka = (n: Num) => Number(n ?? 0);
const teks = (s: string | null) => (s ?? "").replace(/\s+/g, " ").trim();
const tanya = (xs: readonly unknown[]) => xs.map(() => "?").join(",");
const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

const query = <T>(sql: string, params: readonly unknown[] = []) => getSimgos().$queryRawUnsafe<T[]>(sql, ...params);

/** Jalankan per potongan, berurutan (sengaja: satu koneksi). */
async function perPotong<K, T>(kunci: readonly K[], ambil: (potong: K[]) => Promise<T[]>): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < kunci.length; i += 500) out.push(...(await ambil(kunci.slice(i, i + 500))));
  return out;
}

/** Semua barang obat, termasuk yang nonaktif (resep lama tetap menunjuk ke sana). */
export async function queryObat(): Promise<ObatSimgos[]> {
  type Row = { id: Num; nama: string | null; kategori: string | null; generik: string | null; aktif: Num; bertanda: Num };
  const rows = await query<Row>(
    `SELECT ${CAP} b.ID AS id, b.NAMA AS nama, k.NAMA AS kategori, g.DESKRIPSI AS generik, b.\`STATUS\` AS aktif,
            EXISTS (SELECT 1 FROM ${INV}.penggolongan_barang pb WHERE pb.BARANG = b.ID AND pb.PENGGOLONGAN = 1 AND pb.CHECKED = 1) AS bertanda
     FROM ${INV}.barang b
     LEFT JOIN ${INV}.kategori k ON k.ID = b.KATEGORI
     LEFT JOIN ${MASTER}.referensi g ON g.JENIS = 42 AND g.ID = b.GENERIK
     WHERE b.KATEGORI LIKE ?
     ORDER BY b.ID`,
    [KATEGORI_OBAT],
  );
  return rows.map((r) => ({
    id: angka(r.id),
    nama: teks(r.nama) || `Obat ${angka(r.id)}`,
    kategori: teks(r.kategori),
    generik: teks(r.generik),
    aktif: angka(r.aktif) === 1,
    bertanda: angka(r.bertanda) === 1,
  }));
}

/**
 * Item resep dokter untuk `barang` pada periode, menurut tanggal resepnya. Item yang ditandai
 * dihapus (`STATUS = 0`) kebanyakan tetap diserahkan farmasi, jadi hanya yang benar-benar tidak
 * diserahkan yang dianggap dihapus. `ID_ORDER_DETAIL` baru diisi SIMGOS sejak Mei 2026; sebelum
 * itu penyerahan dicocokkan lewat kunjungan farmasi resep itu (`kunjungan.REF`) dan obatnya.
 * DPJP pasien = `kunjungan.DPJP` tempat resep ditulis (selalu terisi di poliklinik, IGD, dan ruang
 * rawat inap). `order_resep.DOKTER_DPJP` sering dokter lain, jadi tidak dipakai.
 * Dosis dan aturan pakai dari resepnya, bukan dari `farmasi`: yang berbeda di sana hampir selalu
 * milik obat penggantinya. `order_detil_resep.ATURAN_PAKAI` tidak pernah diisi.
 */
export async function queryItemResep(dari: string, sebelum: string, barang: readonly number[], cari: string): Promise<ItemResep[]> {
  if (barang.length === 0) return [];
  const norm = /^[\d.\s-]+$/.test(cari) ? Number(cari.replace(/\D/g, "")) : NaN;
  const saring = !cari ? "" : Number.isSafeInteger(norm) ? "AND pd.NORM = ?" : `AND EXISTS (SELECT 1 FROM ${MASTER}.pasien ps WHERE ps.NORM = pd.NORM AND ps.NAMA LIKE ?)`;
  const nilaiCari = !cari ? [] : [Number.isSafeInteger(norm) ? norm : `%${escapeLike(cari)}%`];
  type Row = {
    id: Num; resep: string; tanggal: string; barang: Num; nopen: string; norm: Num; dpjp: Num;
    jk: Num; ruangan: string | null; dosis: string | null; frekuensi: string | null; rute: string | null; keterangan: string | null; statusResep: Num; dihapus: Num; kunjunganBatal: Num;
  };
  const rows = await query<Row>(
    `SELECT ${CAP} d.ID AS id, o.NOMOR AS resep, DATE_FORMAT(o.TANGGAL, ${WAKTU}) AS tanggal, d.FARMASI AS barang,
            pd.NOMOR AS nopen, pd.NORM AS norm, ka.DPJP AS dpjp,
            r.JENIS_KUNJUNGAN AS jk, r.DESKRIPSI AS ruangan,
            d.DOSIS AS dosis, fr.FREKUENSI AS frekuensi, rt.DESKRIPSI AS rute, d.KETERANGAN AS keterangan, o.\`STATUS\` AS statusResep,
            (ka.\`STATUS\` = 0 OR pd.\`STATUS\` = 0) AS kunjunganBatal,
            (d.\`STATUS\` = 0 AND NOT EXISTS (
               SELECT 1 FROM ${PEND}.kunjungan kf
               JOIN ${LAY}.farmasi f ON f.KUNJUNGAN = kf.NOMOR AND f.\`STATUS\` = 2
               WHERE kf.REF = o.NOMOR AND kf.\`STATUS\` <> 0
                 AND (f.ID_ORDER_DETAIL = d.ID OR (COALESCE(f.ID_ORDER_DETAIL, 0) = 0 AND f.FARMASI = d.FARMASI))
            )) AS dihapus
     FROM ${LAY}.order_resep o
     JOIN ${LAY}.order_detil_resep d ON d.ORDER_ID = o.NOMOR AND d.FARMASI IN (${tanya(barang)})
     JOIN ${PEND}.kunjungan ka ON ka.NOMOR = o.KUNJUNGAN
     JOIN ${PEND}.pendaftaran pd ON pd.NOMOR = ka.NOPEN
     JOIN ${MASTER}.ruangan r ON r.ID = ka.RUANGAN
     LEFT JOIN ${MASTER}.frekuensi_aturan_resep fr ON fr.ID = d.FREKUENSI
     LEFT JOIN ${MASTER}.referensi rt ON rt.JENIS = ${REF_RUTE} AND rt.ID = d.RUTE_PEMBERIAN
     WHERE o.TANGGAL >= ? AND o.TANGGAL < ? ${saring}
     ORDER BY o.TANGGAL, o.NOMOR, d.ID`,
    [...barang, `${dari} 00:00:00`, `${sebelum} 00:00:00`, ...nilaiCari],
  );
  return rows.map((r) => ({
    id: String(r.id),
    resep: String(r.resep),
    tanggal: r.tanggal,
    barang: angka(r.barang),
    nopen: String(r.nopen),
    norm: angka(r.norm),
    dpjp: angka(r.dpjp),
    jk: angka(r.jk),
    ruangan: teks(r.ruangan),
    dosis: teks(r.dosis),
    frekuensi: teks(r.frekuensi),
    rute: teks(r.rute),
    keterangan: teks(r.keterangan),
    statusResep: angka(r.statusResep),
    itemDihapus: angka(r.dihapus) === 1,
    kunjunganBatal: angka(r.kunjunganBatal) === 1,
  }));
}

/** Item resep (tidak batal) per barang obat pada periode: menunjukkan obat mana yang berpengaruh. */
export async function queryPemakaian(dari: string, sebelum: string): Promise<Map<number, number>> {
  const rows = await query<{ barang: Num; n: Num }>(
    `SELECT ${CAP} d.FARMASI AS barang, COUNT(*) AS n
     FROM ${LAY}.order_resep o JOIN ${LAY}.order_detil_resep d ON d.ORDER_ID = o.NOMOR
     WHERE o.TANGGAL >= ? AND o.TANGGAL < ? AND o.\`STATUS\` NOT IN (0, 3)
     GROUP BY d.FARMASI`,
    [`${dari} 00:00:00`, `${sebelum} 00:00:00`],
  );
  return new Map(rows.map((r) => [angka(r.barang), angka(r.n)]));
}

export async function queryNamaPasien(norm: readonly number[]): Promise<Map<number, string>> {
  const rows = await perPotong(norm, (ks) =>
    query<{ id: Num; nama: string | null }>(`SELECT ${CAP} ps.NORM AS id, ${MASTER}.getNamaLengkap(ps.NORM) AS nama FROM ${MASTER}.pasien ps WHERE ps.NORM IN (${tanya(ks)})`, ks),
  );
  return new Map(rows.map((r) => [angka(r.id), teks(r.nama)]));
}

export async function queryNamaDokter(id: readonly number[]): Promise<Map<number, string>> {
  const rows = await perPotong(id, (ks) =>
    query<{ id: Num; nama: string | null }>(`SELECT ${CAP} dk.ID AS id, ${MASTER}.getNamaLengkapPegawai(dk.NIP) AS nama FROM ${MASTER}.dokter dk WHERE dk.ID IN (${tanya(ks)})`, ks),
  );
  return new Map(rows.map((r) => [angka(r.id), teks(r.nama)]));
}

const ruangInap = (kunjungan: string, ruang: string) => `JOIN ${MASTER}.ruangan ${ruang} ON ${ruang}.ID = ${kunjungan}.RUANGAN AND ${ruang}.JENIS_KUNJUNGAN = ${JK_RAWAT_INAP}`;

/** Kunjungan rawat inap (tidak batal) milik pendaftaran. */
export async function queryKunjunganInap(nopen: readonly string[]): Promise<KunjunganInap[]> {
  const rows = await perPotong(nopen, (ks) =>
    query<KunjunganInap>(
      `SELECT ${CAP} k.NOPEN AS nopen, k.NOMOR AS nomor, DATE_FORMAT(k.MASUK, ${WAKTU}) AS masuk, DATE_FORMAT(k.KELUAR, ${WAKTU}) AS keluar
       FROM ${PEND}.kunjungan k ${ruangInap("k", "r")}
       WHERE k.NOPEN IN (${tanya(ks)}) AND k.\`STATUS\` IN (1, 2) AND k.MASUK IS NOT NULL`,
      ks,
    ),
  );
  return rows.map((r) => ({ nopen: String(r.nopen), nomor: String(r.nomor), masuk: r.masuk, keluar: r.keluar }));
}

/**
 * Pendaftaran IGD → pendaftaran rawat inap lanjutannya, dengan aturan RL 3.19: yang ditautkan
 * SIMGOS, atau yang didaftarkan sampai 24 jam setelah pasien keluar dari IGD.
 */
export async function queryLanjutInap(nopenIgd: readonly string[]): Promise<Map<string, string>> {
  const rows = await perPotong(nopenIgd, (ks) =>
    query<{ nopen: string; inap: string }>(
      `SELECT ${CAP} v.nopen, pr.NOMOR AS inap
       FROM (
         SELECT pd.NOMOR AS nopen, pd.NORM AS norm, pd.TANGGAL AS daftar, GREATEST(pd.TANGGAL, MAX(COALESCE(ki.KELUAR, pd.TANGGAL))) AS keluar
         FROM ${PEND}.pendaftaran pd
         JOIN ${PEND}.kunjungan ki ON ki.NOPEN = pd.NOMOR AND ki.\`STATUS\` IN (1, 2)
         JOIN ${MASTER}.ruangan ri ON ri.ID = ki.RUANGAN AND ri.JENIS_KUNJUNGAN = ${JK_IGD}
         WHERE pd.NOMOR IN (${tanya(ks)})
         GROUP BY pd.NOMOR, pd.NORM, pd.TANGGAL
       ) v
       JOIN ${PEND}.pendaftaran pr ON pr.NORM = v.norm AND pr.\`STATUS\` IN (1, 2)
       JOIN ${PEND}.tujuan_pasien tr ON tr.NOPEN = pr.NOMOR ${ruangInap("tr", "rr")}
       WHERE (tr.PENDAFTARAN_MASUK_NOMOR = v.nopen OR (pr.TANGGAL > v.daftar AND pr.TANGGAL <= v.keluar + INTERVAL 1 DAY))
         AND EXISTS (SELECT 1 FROM ${PEND}.kunjungan kr WHERE kr.NOPEN = pr.NOMOR AND kr.RUANGAN = tr.RUANGAN AND kr.\`STATUS\` IN (1, 2))
       ORDER BY COALESCE(tr.PENDAFTARAN_MASUK_NOMOR = v.nopen, 0) DESC, pr.TANGGAL, pr.NOMOR`,
      ks,
    ),
  );
  const out = new Map<string, string>();
  for (const r of rows) if (!out.has(String(r.nopen))) out.set(String(r.nopen), String(r.inap));
  return out;
}

/** Diagnosa dan prosedur aktif, klinis maupun grouper (dipilih di `susunKode`), menurut urutan dicatat. */
export async function queryKode(nopen: readonly string[]): Promise<BarisKode[]> {
  type Row = { nopen: string; jenis: BarisKode["jenis"]; kode: string | null; teks: string | null; utama: Num; grouper: Num };
  const rows = await perPotong(nopen, (ks) =>
    query<Row>(
      `SELECT ${CAP} x.nopen, x.jenis, x.kode, x.teks, x.utama, x.grouper FROM (
         SELECT md.NOPEN AS nopen, 'diagnosa' AS jenis, md.ID AS id, md.KODE AS kode, md.DIAGNOSA AS teks, md.UTAMA = 1 AS utama, md.INA_GROUPER = 1 AS grouper
         FROM ${MR}.diagnosa md WHERE md.NOPEN IN (${tanya(ks)}) AND md.\`STATUS\` = 1
         UNION ALL
         SELECT mp.NOPEN, 'tindakan', mp.ID, mp.KODE, mp.TINDAKAN, 0, mp.INA_GROUPER = 1
         FROM ${MR}.prosedur mp WHERE mp.NOPEN IN (${tanya(ks)}) AND mp.\`STATUS\` = 1
       ) x ORDER BY x.id`,
      [...ks, ...ks],
    ),
  );
  return rows.map((r) => ({
    nopen: String(r.nopen),
    jenis: r.jenis,
    kode: teks(r.kode).toUpperCase(),
    teks: teks(r.teks),
    utama: angka(r.utama) === 1,
    grouper: angka(r.grouper) === 1,
  }));
}
