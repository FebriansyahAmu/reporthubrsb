// ============================================================================
// Migrasi ARSIP penyesuaian Task Antrean BPJS → DB APLIKASI `reporthub` (RW).
// BUKAN SIMGOS. Idempoten: CREATE TABLE IF NOT EXISTS (tanpa DROP → AMAN diulang).
// Portabel + env-first (process.env.DATABASE_URL_APP dulu, fallback file .env).
// Jalankan:
//   dev (host):        node scripts/db/migrate-antrean-snapshot.mjs
//   produksi (Docker): docker compose run --rm migrate scripts/db/migrate-antrean-snapshot.mjs
// DDL referensi manusiawi: scripts/db/antrean-snapshot.sql
// ============================================================================
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(import.meta.url);
const mariadb = require("mariadb");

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
  } catch { /* tak ada .env (mis. container) → andalkan process.env */ }
  return null;
}

const url = envUrl("DATABASE_URL_APP");
if (!url) throw new Error("DATABASE_URL_APP tidak ditemukan (process.env atau .env)");
const u = new URL(url);
const database = u.pathname.replace(/^\//, "");
if (database !== "reporthub") console.warn(`[peringatan] target DB = "${database}" (diharapkan "reporthub")`);

const DDL = [
  `CREATE TABLE IF NOT EXISTS antrean_task_snapshot (
    id                   VARCHAR(30)  NOT NULL PRIMARY KEY,
    tanggal_kunjungan    DATE         NOT NULL,
    status               VARCHAR(16)  NOT NULL DEFAULT 'AKTIF',
    total_antrean        INT          NOT NULL DEFAULT 0,
    total_baris          INT          NOT NULL DEFAULT 0,
    catatan              TEXT         NULL,
    dibuat_oleh          VARCHAR(191) NULL,
    dibuat_oleh_nama     VARCHAR(191) NULL,
    dipulihkan_oleh      VARCHAR(191) NULL,
    dipulihkan_oleh_nama VARCHAR(191) NULL,
    dipulihkan_pada      DATETIME(3)  NULL,
    created_at           DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at           DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    KEY idx_snap_tanggal (tanggal_kunjungan),
    KEY idx_snap_status (status),
    KEY idx_snap_created (created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS antrean_task_snapshot_baris (
    id            VARCHAR(30)  NOT NULL PRIMARY KEY,
    snapshot_id   VARCHAR(30)  NOT NULL,
    antrian       VARCHAR(16)  NOT NULL,
    task_row_id   VARCHAR(32)  NOT NULL,
    task_id       TINYINT      NOT NULL,
    tanggal_lama  VARCHAR(32)  NOT NULL,
    tanggal_baru  VARCHAR(32)  NOT NULL,
    poli          VARCHAR(120) NULL,
    nama_pasien   VARCHAR(191) NULL,
    created_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    KEY idx_snapbaris_snapshot (snapshot_id),
    KEY idx_snapbaris_antrian (antrian),
    CONSTRAINT fk_snapbaris_snapshot FOREIGN KEY (snapshot_id)
      REFERENCES antrean_task_snapshot(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
];

const conn = await mariadb.createConnection({
  host: u.hostname, port: u.port ? Number(u.port) : 3306,
  user: decodeURIComponent(u.username), password: decodeURIComponent(u.password),
  database, connectTimeout: 10000, multipleStatements: false,
});

try {
  console.log(`Target DB: ${database} @ ${u.hostname}\n— Membuat tabel arsip antrean…`);
  for (const stmt of DDL) {
    const name = stmt.match(/antrean_task_snapshot[a-z_]*/)[0];
    await conn.query(stmt);
    console.log(`  ✓ ${name}`);
  }

  console.log("\n— Ringkasan baris:");
  for (const t of ["antrean_task_snapshot", "antrean_task_snapshot_baris"]) {
    const n = (await conn.query(`SELECT COUNT(*) n FROM ${t}`))[0].n;
    console.log(`  ${t.padEnd(30)} ${Number(n)}`);
  }
  console.log("\nSelesai.");
} finally {
  await conn.end();
}
