import "server-only";
import { getSimgos } from "@/server/db/simgos.client";
import { SIMGOS_DB } from "@/server/db/simgos-databases";
import { KOLOM_TRIASE, SEGMEN_RE, type JsonTriase, type KolomTriase, type UbahTriase } from "./triase.simrs";

/**
 * ⚠️⚠️ PENGECUALIAN TULIS SIMGOS #2 (disetujui user 18 Des 2026) ⚠️⚠️
 *
 * RM.04 Triase (Form RM) memperbarui ISI baris `medicalrecord.triage` episode
 * yang tertaut. Batasan KETAT:
 *   • HANYA `UPDATE ... SET <kolom JSON> = JSON_SET(...)` per kunci, pada
 *     kolom daftar putih `KOLOM_TRIASE`. TIDAK ada INSERT / DELETE / DDL;
 *     STATUS, TANGGAL, PLAN, OLEH, identitas tak pernah disentuh.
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
