// ============================================================================
// Runner DDL Komite Keperawatan → DB aplikasi `reporthub` (RW). BUKAN SIMGOS.
// Menjalankan scripts/db/komite-keperawatan.sql (idempoten: CREATE TABLE IF NOT
// EXISTS komkep_*), lalu mengisi unit penempatan bawaan HANYA bila tabel unit
// masih kosong (unit yang diubah/dihapus pengguna tidak dihidupkan lagi), jadwal
// Program Kerja 2026 (Poin M) HANYA bila belum ada program kerja satu tahun pun, dan
// nama-nama pelatihan HANYA bila tabelnya belum pernah terisi.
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

const TABLES = [
  "komkep_unit",
  "komkep_tenaga",
  "komkep_izin",
  "komkep_berkas",
  "komkep_proses",
  "komkep_log",
  "komkep_proker",
  "komkep_proker_kegiatan",
  "komkep_proker_jadwal",
  "komkep_dokumen",
  "komkep_kegiatan_log",
  "komkep_posisi",
  "komkep_pengaturan",
  "komkep_rapat",
  "komkep_rapat_peserta",
  "komkep_rapat_agenda",
  "komkep_rapat_tindak",
  "komkep_disiplin",
  "komkep_surat_peringatan",
  "komkep_pelatihan",
  "komkep_pelatihan_peserta",
];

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

/**
 * Program Kerja Komite Keperawatan dan Kebidanan 2026, Poin M: 12 kegiatan, 49 jadwal.
 * [kelompok, nama, bulan, bersyarat]. Masuk sebagai draf: lembar penetapannya belum ada.
 */
const SETIAP_BULAN = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const PROKER_2026 = [
  ["UMUM", "Menyusun rencana kerja masing-masing subkomite", [1]],
  ["UMUM", "Melaksanakan program kerja masing-masing subkomite", [1]],
  ["KREDENSIAL", "Memperbarui data staf: ijazah, STR, SIP, seminar, dan pelatihan", [4, 5, 6]],
  ["KREDENSIAL", "Melaksanakan kredensial dan rekredensial", [7, 8, 11, 12]],
  ["MUTU", "Menyusun Panduan Praktik Klinik (PPK) masing-masing", [7, 8, 9]],
  ["MUTU", "Merekomendasikan pengembangan profesional berkelanjutan (pelatihan)", [1, 4, 7, 10]],
  ["MUTU", "Sosialisasi audit keperawatan dan kebidanan", [8]],
  ["MUTU", "Monitoring dan evaluasi mutu pelayanan dengan audit keperawatan dan kebidanan", [7, 12]],
  ["MUTU", "Evaluasi kinerja staf keperawatan dan kebidanan", [3, 6, 9, 12]],
  ["ETIK", "Pengawasan kode etik keperawatan dan kebidanan", SETIAP_BULAN],
  ["ETIK", "Evaluasi bila terjadi pelanggaran etik keperawatan dan kebidanan", SETIAP_BULAN, true],
  ["ETIK", "Menyusun rencana tindak lanjut (RTL) atas temuan masalah atau hambatan", [7, 12]],
];

/**
 * Kebutuhan pelatihan menurut perencanaan komite 2025–2027, yang bernama ganda digabung:
 * [nama, untuk, prioritas, keterangan]. Prioritas hanya diisi bila ada dasarnya (aturan atau
 * Skala Prioritas 2025, lihat Lampiran PRD Kebutuhan Pelatihan); sisanya dinilai komite.
 */
const PELATIHAN_AWAL = [
  ["Keperawatan kanker dasar", "PERAWAT"],
  ["Perioperatif kamar bedah", "PERAWAT", "TINGGI"],
  ["Endoskopi", "PERAWAT"],
  ["Kemoterapi", "PERAWAT"],
  ["Kardiovaskular", "PERAWAT"],
  ["Kateterisasi jantung", "PERAWAT"],
  ["Saraf dasar", "PERAWAT"],
  ["Neuro", "PERAWAT"],
  ["Asuhan keperawatan neuro/stroke", "PERAWAT"],
  ["Hemodialisis", "PERAWAT", "TINGGI"],
  ["Kamar bedah urologi", "PERAWAT"],
  ["Mata dasar", "PERAWAT", "TINGGI"],
  ["ICU/ICCU", "PERAWAT", "TINGGI"],
  ["PONEK", "KEDUANYA", "TINGGI"],
  ["Anestesi", "PERAWAT"],
  ["PPI dasar", "KEDUANYA", "TINGGI"],
  ["IPCN", "PERAWAT", "TINGGI"],
  ["BTCLS", "PERAWAT", "TINGGI"],
  ["Radiologi", "PERAWAT", "SEDANG"],
  ["Contraception Technology Update (CTU)", "BIDAN"],
  ["NICU", "KEDUANYA", "SEDANG"],
  ["PICU", "KEDUANYA", "SEDANG"],
  ["Asuhan Persalinan Normal (APN)", "BIDAN"],
  ["PPGDON", "BIDAN"],
  ["Manajemen kepala ruangan", "KEDUANYA"],
  ["Konseling menyusui", "BIDAN"],
  ["Pelayanan ANC, persalinan, nifas, dan SHK", "BIDAN"],
  ["Pengelola imunisasi", "BIDAN"],
  ["Manajer pelayanan pasien (MPP/case manager)", "KEDUANYA"],
  ["Asesor kredensialing", "KEDUANYA", null, "Kuota 1 perawat dan 1 bidan"],
  ["ACLS", "PERAWAT", "TINGGI"],
  ["Emergency Nursing Intermediate Level (ENIL)", "PERAWAT"],
  ["USG", "PERAWAT"],
  ["AMED dan AFAMS", "PERAWAT"],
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

  if (Number((await conn.query("SELECT COUNT(*) n FROM komkep_proker"))[0].n) === 0) {
    const kegiatan = PROKER_2026.map(([kelompok, nama, bulan, bersyarat = false], i) => ({
      id: randomBytes(12).toString("hex"), kelompok, nama, bulan, bersyarat, urutan: (i + 1) * 10,
    }));
    await conn.beginTransaction();
    try {
      await conn.query("INSERT INTO komkep_proker (tahun) VALUES (2026)");
      await conn.batch(
        "INSERT INTO komkep_proker_kegiatan (id, tahun, kelompok, urutan, nama, bersyarat) VALUES (?, 2026, ?, ?, ?, ?)",
        kegiatan.map((k) => [k.id, k.kelompok, k.urutan, k.nama, k.bersyarat ? 1 : 0]),
      );
      await conn.batch(
        "INSERT INTO komkep_proker_jadwal (id, kegiatan_id, bulan) VALUES (?, ?, ?)",
        kegiatan.flatMap((k) => k.bulan.map((b) => [randomBytes(12).toString("hex"), k.id, b])),
      );
      await conn.commit();
    } catch (e) {
      await conn.rollback();
      throw e;
    }
    console.log(`— Program kerja 2026: ${kegiatan.length} kegiatan, ${kegiatan.reduce((n, k) => n + k.bulan.length, 0)} jadwal ditambahkan`);
  } else {
    console.log("— Program kerja: sudah ada, tidak diubah");
  }

  // Yang sudah dihapus komite ikut dihitung, supaya tidak muncul lagi.
  if (Number((await conn.query("SELECT COUNT(*) n FROM komkep_pelatihan"))[0].n) === 0) {
    await conn.batch(
      "INSERT INTO komkep_pelatihan (id, nama, untuk, prioritas, keterangan) VALUES (?, ?, ?, ?, ?)",
      PELATIHAN_AWAL.map(([nama, untuk, prioritas = null, keterangan = ""]) => [randomBytes(12).toString("hex"), nama, untuk, prioritas, keterangan]),
    );
    console.log(`— Kebutuhan pelatihan: ${PELATIHAN_AWAL.length} nama ditambahkan`);
  } else {
    console.log("— Kebutuhan pelatihan: sudah ada, tidak diubah");
  }

  console.log("\n— Ringkasan baris:");
  for (const t of TABLES) {
    const n = (await conn.query(`SELECT COUNT(*) n FROM ${t}`))[0].n;
    console.log(`  ${t.padEnd(24)} ${Number(n)}`);
  }
  console.log("\nSelesai.");
} finally {
  await conn.end();
}
