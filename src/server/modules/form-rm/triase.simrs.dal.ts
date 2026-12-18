import "server-only";
import { getSimgos } from "@/server/db/simgos.client";
import { SIMGOS_DB } from "@/server/db/simgos-databases";
import {
  KOLOM_TRIASE,
  KOLOM_TRIASE_BARU,
  SEGMEN_RE,
  type JsonTriase,
  type KolomTriase,
  type TriaseBaru,
  type UbahTriase,
} from "./triase.simrs";

/**
 * ⚠️⚠️ PENGECUALIAN TULIS SIMGOS #2 (disetujui user 18 Des 2026) ⚠️⚠️
 *
 * RM.04 Triase (Form RM) memperbarui ISI baris `medicalrecord.triage` episode
 * yang tertaut. Batasan KETAT:
 *   • Pembaruan: HANYA `UPDATE ... SET <kolom JSON> = JSON_SET(...)` per
 *     kunci, pada kolom daftar putih `KOLOM_TRIASE`; STATUS, TANGGAL, PLAN,
 *     OLEH, identitas tak pernah disentuh.
 *   • Baris BARU (`buatTriase`, izin user 18 Des 2026): hanya saat isian
 *     FINAL dan episode belum punya triase; identitas pasien disalin di SQL
 *     dari master SIMGOS sendiri (tak lewat aplikasi), dijaga NOPEN + NORM.
 *   • Pembatalan (`batalkanTriaseBuatan`): STATUS = 0 HANYA untuk baris yang
 *     dulu dibuat Form RM (tercatat di arsip). TIDAK ada DELETE / DDL.
 *   • Selalu by PK (`ID`) + guard `NOPEN` + `STATUS <> 0`.
 *   • Nilai di-bind (`?`); literal path JSON hanya dari segmen `[A-Z0-9_]`.
 *   • Baris dikunci (`FOR UPDATE`) selama rencana dihitung → nilai lama di
 *     arsip = nilai sesungguhnya sebelum ditulis.
 * Struktur SIMGOS tidak diubah (HIGH ALERT no schema change tetap dihormati).
 */

type TxSimgos = Parameters<Parameters<ReturnType<typeof getSimgos>["$transaction"]>[0]>[0];

export type BarisTriaseTulis = { id: number; nopen: string; status: number; json: JsonTriase };

/** Kolom JSON → teks (CAST) agar tak bergantung cara driver memetakan JSON. */
const PILIH_KOLOM = KOLOM_TRIASE.map((k) => `CAST(t.\`${k}\` AS CHAR) AS \`${k}\``).join(", ");

function uraiJson(v: unknown): Record<string, unknown> | null {
  if (v == null) return null;
  if (typeof v === "object") return v as Record<string, unknown>;
  try {
    const o: unknown = JSON.parse(String(v));
    return typeof o === "object" && o !== null && !Array.isArray(o) ? (o as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * Triase aktif terakhir satu episode (sama dengan sumber isi otomatis
 * `queryTriaseSimgos`), DIKUNCI untuk ditulis dalam transaksi `tx`.
 */
export async function kunciTriaseEpisode(tx: TxSimgos, nopen: string): Promise<BarisTriaseTulis | null> {
  const sql = `
    SELECT t.ID, t.NOPEN, t.STATUS, ${PILIH_KOLOM}
    FROM ${SIMGOS_DB.MEDICALRECORD}.triage t
    WHERE t.NOPEN = ? AND t.STATUS <> 0
    ORDER BY t.TANGGAL DESC, t.ID DESC
    LIMIT 1
    FOR UPDATE`;
  const rows = await tx.$queryRawUnsafe<Record<string, unknown>[]>(sql, nopen);
  const r = rows[0];
  if (!r) return null;
  const json: JsonTriase = {};
  for (const k of KOLOM_TRIASE) json[k] = uraiJson(r[k]);
  return { id: Number(r.ID), nopen: String(r.NOPEN), status: Number(r.STATUS), json };
}

/** Baris triase by PK (dikunci) — untuk pemulihan arsip. */
export async function kunciTriaseId(tx: TxSimgos, id: number, nopen: string): Promise<BarisTriaseTulis | null> {
  const sql = `
    SELECT t.ID, t.NOPEN, t.STATUS, ${PILIH_KOLOM}
    FROM ${SIMGOS_DB.MEDICALRECORD}.triage t
    WHERE t.ID = ? AND t.NOPEN = ? AND t.STATUS <> 0
    FOR UPDATE`;
  const rows = await tx.$queryRawUnsafe<Record<string, unknown>[]>(sql, id, nopen);
  const r = rows[0];
  if (!r) return null;
  const json: JsonTriase = {};
  for (const k of KOLOM_TRIASE) json[k] = uraiJson(r[k]);
  return { id: Number(r.ID), nopen: String(r.NOPEN), status: Number(r.STATUS), json };
}

/**
 * Terapkan perubahan per kunci JSON (satu UPDATE by PK). Mengembalikan jumlah
 * baris terpengaruh (1 = berhasil; 0 = baris tak lagi cocok guard).
 */
export async function tulisTriase(tx: TxSimgos, id: number, nopen: string, ubah: readonly UbahTriase[]): Promise<number> {
  if (ubah.length === 0) return 0;
  const perKolom = new Map<KolomTriase, UbahTriase[]>();
  for (const u of ubah) {
    if (!(KOLOM_TRIASE as readonly string[]).includes(u.kolom)) throw new Error("Kolom triase di luar daftar putih");
    if (u.path.length === 0 || u.path.some((s) => !SEGMEN_RE.test(s))) throw new Error("Path JSON triase tidak sah");
    perKolom.set(u.kolom, [...(perKolom.get(u.kolom) ?? []), u]);
  }
  const set: string[] = [];
  const nilai: (string | number)[] = [];
  for (const [kolom, daftar] of perKolom) {
    const pasangan = daftar.map((u) => {
      nilai.push(u.baru);
      // Angka → JSON integer (CAST), teks → JSON string.
      return `'$.${u.path.join(".")}', ${typeof u.baru === "number" ? "CAST(? AS SIGNED)" : "?"}`;
    });
    set.push(`\`${kolom}\` = JSON_SET(COALESCE(\`${kolom}\`, JSON_OBJECT()), ${pasangan.join(", ")})`);
  }
  const sql = `
    UPDATE ${SIMGOS_DB.MEDICALRECORD}.triage
    SET ${set.join(", ")}
    WHERE ID = ? AND NOPEN = ? AND STATUS <> 0`;
  return tx.$executeRawUnsafe(sql, ...nilai, id, nopen);
}

/** Transaksi SIMGOS singkat untuk tulis triase (kunci baris dilepas saat selesai). */
export function transaksiTriase<T>(fn: (tx: TxSimgos) => Promise<T>): Promise<T> {
  return getSimgos().$transaction(fn, { timeout: 10_000, maxWait: 5_000 });
}

/* ---------------------------------------------------- baris baru (FINAL) */

export type PenggunaSimgos = { id: number; nip: string | null };

/**
 * Pengguna SIMGOS aktif untuk kolom `OLEH` — by LOGIN (akun Form RM sumber
 * SIMGOS) atau by ID cadangan (env). Kolom PASSWORD tak pernah dipilih.
 */
export async function cariPenggunaSimgos(by: { login: string } | { id: number }): Promise<PenggunaSimgos | null> {
  const [kolom, nilai] = "login" in by ? ["LOGIN", by.login] : ["ID", by.id];
  const rows = await getSimgos().$queryRawUnsafe<{ ID: number; NIP: string | null }[]>(
    `SELECT u.ID, u.NIP FROM ${SIMGOS_DB.APLIKASI}.pengguna u WHERE u.${kolom} = ? AND u.STATUS = 1 LIMIT 2`,
    nilai,
  );
  return rows.length === 1 ? { id: Number(rows[0].ID), nip: rows[0].NIP ? String(rows[0].NIP) : null } : null;
}

/**
 * Buat baris triase episode dari isian FINAL. Satu `INSERT ... SELECT`:
 * identitas (NORM, NIK, NAMA, tgl lahir, JK) disalin dari master SIMGOS,
 * KUNJUNGAN = kunjungan IGD pertama pendaftaran itu. Tak ada baris (NOPEN/NORM
 * tak cocok, pendaftaran batal, tanpa kunjungan IGD) → 0, tak ada yang dibuat.
 * Dokter/perawat = pengguna pembuat bila NIP-nya terdaftar sebagai dokter/perawat.
 * Mengembalikan ID baru (0 bila tak dibuat). Panggil di dalam `transaksiTriase`
 * SETELAH `kunciTriaseEpisode` memastikan episode belum punya triase.
 */
export async function buatTriase(
  tx: TxSimgos,
  isi: { nopen: string; norm: string; baru: TriaseBaru; pengguna: PenggunaSimgos },
): Promise<number> {
  const M = SIMGOS_DB.MASTER;
  const P = SIMGOS_DB.PENDAFTARAN;
  const kolomJson = KOLOM_TRIASE_BARU.map((k) => `\`${k}\``).join(", ");
  const nilaiJson = KOLOM_TRIASE_BARU.map(() => "CAST(? AS JSON)").join(", ");
  const sql = `
    INSERT INTO ${SIMGOS_DB.MEDICALRECORD}.triage
      (NORM, NOPEN, KUNJUNGAN, NIK, NAMA, TANGGAL_LAHIR, JENIS_KELAMIN, TANGGAL, ${kolomJson},
       KRITERIA, HANDOVER, PLAN, OLEH, TANGGAL_FINAL, DOKTER_ID, PERAWAT_ID, STATUS)
    SELECT p.NORM, pd.NOMOR, k.NOMOR,
      (SELECT ki.NOMOR FROM ${M}.kartu_identitas_pasien ki WHERE ki.NORM = p.NORM AND ki.JENIS = 1 LIMIT 1),
      p.NAMA, p.TANGGAL_LAHIR, p.JENIS_KELAMIN, COALESCE(?, NOW()), ${nilaiJson},
      '', '', ?, ?, NOW(),
      (SELECT d.ID FROM ${M}.dokter d WHERE d.NIP = ? AND d.STATUS = 1 LIMIT 1),
      (SELECT pr.ID FROM ${M}.perawat pr WHERE pr.NIP = ? AND pr.STATUS = 1 LIMIT 1),
      2
    FROM ${P}.pendaftaran pd
    JOIN ${M}.pasien p ON p.NORM = pd.NORM
    JOIN ${P}.kunjungan k ON k.NOPEN = pd.NOMOR AND k.STATUS <> 0
    JOIN ${M}.ruangan r ON r.ID = k.RUANGAN AND r.JENIS_KUNJUNGAN = 2
    WHERE pd.NOMOR = ? AND pd.NORM = ? AND pd.STATUS <> 0
    ORDER BY k.MASUK ASC, k.NOMOR ASC
    LIMIT 1`;
  const { baru, pengguna } = isi;
  const nip = pengguna.nip ?? "";
  const n = await tx.$executeRawUnsafe(
    sql,
    baru.tanggal,
    ...KOLOM_TRIASE_BARU.map((k) => JSON.stringify(baru.json[k])),
    baru.plan,
    pengguna.id,
    nip,
    nip,
    isi.nopen,
    isi.norm,
  );
  if (n === 0) return 0;
  if (n !== 1) throw Object.assign(new Error("INSERT triage tidak tepat satu baris"), { code: `BARIS_${n}` });
  const [r] = await tx.$queryRawUnsafe<{ ID: number | bigint }[]>("SELECT LAST_INSERT_ID() AS ID");
  return Number(r?.ID ?? 0);
}

/**
 * Batalkan (STATUS = 0) baris yang dulu DIBUAT Form RM — dipakai saat tautan
 * dilepas (salah pasien) atau isian dibatalkan. 1 = dibatalkan, 0 = baris tak
 * ada / sudah batal.
 */
export async function batalkanTriaseBuatan(tx: TxSimgos, id: number, nopen: string): Promise<number> {
  return tx.$executeRawUnsafe(
    `UPDATE ${SIMGOS_DB.MEDICALRECORD}.triage SET STATUS = 0 WHERE ID = ? AND NOPEN = ? AND STATUS <> 0`,
    id,
    nopen,
  );
}
