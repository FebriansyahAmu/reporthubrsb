// ============================================================================
// Runner DDL Komite Keperawatan → DB aplikasi `reporthub` (RW). BUKAN SIMGOS.
// Menjalankan scripts/db/komite-keperawatan.sql (idempoten: CREATE TABLE IF NOT
// EXISTS komkep_*), lalu mengisi unit penempatan bawaan HANYA bila tabel unit
// masih kosong (unit yang diubah/dihapus pengguna tidak dihidupkan lagi).
// Data pegawai TIDAK ada di sini (tidak boleh masuk git) → lewat Impor Excel.
// Jalankan:
//   dev (host): node scripts/db/migrate-komite-keperawatan.mjs
//   produksi (Docker): docker compose run --rm migrate scripts/db/migrate-komite-keperawatan.mjs
// ============================================================================
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../..");
const require = createRequire(import.meta.url);
const mariadb = require("mariadb");

const TABLES = ["komkep_unit", "komkep_tenaga", "komkep_izin", "komkep_berkas", "komkep_proses", "komkep_log"];

/** Unit bawaan: [nama, kelompok rekap, melayani pasien]. Urutan = urutan tampil. */
const UNIT_BAWAAN = [
  ["IGD", "IGD", true],
  ["IRDO", "IRDO", true],
  ["Rawat Inap", "Rawat Inap", true],
  ["ICU", "Rawat Inap", true],
  ["Nifas", "Nifas", true],
  ["Kamar Operasi", "Kamar Operasi", true],
  ["Poliklinik", "Poliklinik", true],
  ["Poli Anak", "Poliklinik", true],
  ["Poli Bedah", "Poliklinik", true],
  ["Poli Mata", "Poliklinik", true],
  ["Poli MCU", "Poliklinik", true],
  ["Poli Obsgyn", "Poliklinik", true],
  ["Poli Saraf", "Poliklinik", true],
  ["Poli TB", "Poliklinik", true],
  ["Admisi", "Administrasi", false],
  ["Kasir", "Administrasi", false],
  ["Rekam Medis", "Administrasi", false],
  ["Manajemen", "Manajemen", false],
  ["Bidang Pelayanan", "Manajemen", false],
];

// Env: utamakan process.env (env_file Docker), fallback baca .env dari root.
function envUrl(name) {
  if (process.env[name]) return process.env[name];
  try {
    const txt = readFileSync(`${ROOT}/.env`, "utf8");
    for (const line of txt.split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith("#")) continue;
      const m = t.match(new RegExp(`^${name}\\s*=\\s*["']?([^"']+)["']?`));
      if (m) return m[1];
    }
  } catch { /* tak ada file .env (mis. di container) → andalkan process.env */ }
  return null;
}

/** Pecah file SQL jadi statement: buang komentar `--`, pisah di `;` akhir baris. */
function statements(sql) {
  return sql
    .split(/\r?\n/)
    .map((l) => l.replace(/--.*$/, "").trimEnd())
    .join("\n")
    .split(/;\s*(?:\n|$)/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const url = envUrl("DATABASE_URL_APP");
if (!url) throw new Error("DATABASE_URL_APP tidak ditemukan (process.env atau .env)");
const u = new URL(url);
const database = u.pathname.replace(/^\//, "");
if (database !== "reporthub") console.warn(`[peringatan] target DB = "${database}" (diharapkan "reporthub")`);

const ddl = statements(readFileSync(resolve(HERE, "komite-keperawatan.sql"), "utf8"));
// Pagar pengaman: file ini hanya boleh berisi CREATE TABLE IF NOT EXISTS untuk tabel komkep_*.
for (const s of ddl) {
  if (!/^CREATE TABLE IF NOT EXISTS\s+`?komkep_[a-z_]+`?\s/i.test(s)) {
    throw new Error(`Statement tak diizinkan di migrasi idempoten:\n${s.slice(0, 120)}`);
  }
}

const conn = await mariadb.createConnection({
  host: u.hostname, port: u.port ? Number(u.port) : 3306,
  user: decodeURIComponent(u.username), password: decodeURIComponent(u.password),
  database, connectTimeout: 10000, multipleStatements: false,
});

try {
  console.log(`Target DB: ${database} @ ${u.hostname}\n— Membuat tabel Komite Keperawatan…`);
  for (const stmt of ddl) {
    const name = stmt.match(/EXISTS\s+`?([a-z0-9_]+)`?/i)[1];
    await conn.query(stmt);
    console.log(`  ✓ ${name}`);
  }

  const ada = Number((await conn.query("SELECT COUNT(*) n FROM komkep_unit"))[0].n);
  if (ada === 0) {
    await conn.batch(
      "INSERT INTO komkep_unit (id, nama, kelompok, pelayanan, urutan) VALUES (?, ?, ?, ?, ?)",
      UNIT_BAWAAN.map(([nama, kelompok, pelayanan], i) => [randomBytes(12).toString("hex"), nama, kelompok, pelayanan ? 1 : 0, (i + 1) * 10]),
    );
    console.log(`\n— Unit penempatan bawaan: ${UNIT_BAWAAN.length} ditambahkan`);
  } else {
    console.log(`\n— Unit penempatan: ${ada} sudah ada, tidak diubah`);
  }

  console.log("\n— Ringkasan baris:");
  for (const t of TABLES) {
    const n = (await conn.query(`SELECT COUNT(*) n FROM ${t}`))[0].n;
    console.log(`  ${t.padEnd(16)} ${Number(n)}`);
  }
  console.log("\nSelesai.");
} finally {
  await conn.end();
}
