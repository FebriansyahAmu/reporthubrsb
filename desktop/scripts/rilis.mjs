// Bangun installer bertanda tangan + siapkan paket rilis untuk server ReportHub.
//
//   npm run rilis -- [--catatan "Perbaikan ..."] [--pasang-ke <STORAGE_DIR>] [--cek]
//   (--cek: periksa kunci tanda tangan, alamat server, & pin saja, tanpa membangun)
//
// Nilai berikut dibaca dari .env proyek (TIDAK di git) dan ditanam ke exe:
//   REPORTHUB_URL            server utama, mis. https://10.202.1.103:8444
//   REPORTHUB_URL_CADANGAN   opsional — dipakai bila server utama tak terjangkau saat dibuka
//   REPORTHUB_KEY_SHA256     pin KUNCI PUBLIK server (tetap walau sertifikat diperpanjang,
//                            selama certbot `reuse_key = True`) — dianjurkan
//   REPORTHUB_CERT_SHA256    pin SERTIFIKAT (berubah tiap perpanjangan) — opsional/transisi
// Pin = daftar sidik SHA-256 (64 hex) dipisah koma; berlaku untuk alamat https di atas.
//
// Kunci tanda tangan dibaca dari env TAURI_SIGNING_PRIVATE_KEY (+ _PASSWORD), atau
// dari %USERPROFILE%\.tauri\audittrail-rsboltim.key(.password). Kunci privat TIDAK
// pernah ditulis ke repo maupun ke folder rilis. Alamat server bawaan installer =
// REPORTHUB_URL: env sesi (mis. `$env:REPORTHUB_URL = …`) bila diisi, selain itu dari
// `.env` proyek. Hanya kunci itu yang diambil dari `.env` — rahasia server lain tidak
// pernah masuk ke proses build. Kosong → installer wajib berkas reporthub.json.
//
// Hasil: desktop/rilis/<versi>/{rilis.json, <installer>.exe}. Salin isinya ke folder
// `storage/desktop/` server ReportHub (atau pakai --pasang-ke untuk menyalin langsung).
import { spawnSync } from "node:child_process";
import { createHash, X509Certificate } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import net from "node:net";
import { homedir } from "node:os";
import tls from "node:tls";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DESKTOP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const conf = JSON.parse(readFileSync(path.join(DESKTOP, "src-tauri", "tauri.conf.json"), "utf8"));
const versi = conf.version;
if (!/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(versi)) throw new Error(`version di tauri.conf.json tidak sah: ${versi}`);

const arg = (nama) => {
  const i = process.argv.indexOf(nama);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const catatan = (arg("--catatan") ?? "").slice(0, 2000);
const pasangKe = arg("--pasang-ke");

// Kunci tanda tangan: env lebih dulu, lalu lokasi bawaan di profil pengguna.
const env = { ...process.env };
if (!env.TAURI_SIGNING_PRIVATE_KEY) {
  const kunci = path.join(homedir(), ".tauri", "audittrail-rsboltim.key");
  if (!existsSync(kunci)) throw new Error(`Kunci tanda tangan tidak ditemukan (${kunci}). Lihat docs/desktop-tauri.md.`);
  env.TAURI_SIGNING_PRIVATE_KEY = readFileSync(kunci, "utf8");
  const sandi = `${kunci}.password`;
  if (!env.TAURI_SIGNING_PRIVATE_KEY_PASSWORD && existsSync(sandi)) env.TAURI_SIGNING_PRIVATE_KEY_PASSWORD = readFileSync(sandi, "utf8").trim();
}
/** Nilai satu kunci dari `.env` proyek (tanpa memuat kunci lain). */
function dariDotEnv(kunci) {
  const berkas = path.join(DESKTOP, "..", ".env");
  if (!existsSync(berkas)) return undefined;
  for (const baris of readFileSync(berkas, "utf8").split(/\r?\n/)) {
    const m = new RegExp(`^\\s*${kunci}\\s*=\\s*(.*?)\\s*$`).exec(baris);
    if (m) return m[1].replace(/^(["'])(.*)\1$/, "$2");
  }
  return undefined;
}
const nilai = (kunci) => (process.env[kunci] ?? dariDotEnv(kunci) ?? "").trim();

/** Aturan yang sama dengan `konfigurasi::urai_alamat` (Rust): origin http(s) murni. */
function originMurni(teks) {
  let u;
  try {
    u = new URL(teks);
  } catch {
    return null;
  }
  const sah = (u.protocol === "http:" || u.protocol === "https:") && u.hostname && !u.username && !u.password && u.pathname === "/" && !u.search && !u.hash && !teks.includes("?") && !teks.includes("#");
  return sah ? u.origin : null;
}

const alamat = nilai("REPORTHUB_URL");
if (alamat) {
  const origin = originMurni(alamat);
  if (!origin) throw new Error(`REPORTHUB_URL tidak sah: "${alamat}" — harus origin saja, mis. http://10.0.0.5:3000 (tanpa path).`);
  env.REPORTHUB_URL = origin;
  console.log(`Alamat server bawaan: ${origin}${process.env.REPORTHUB_URL ? " (env sesi)" : " (.env)"}`);
  // Pembaruan otomatis mengunduh paket dari URL yang dibuat server dari origin publiknya.
  const publik = originMurni(nilai("PUBLIC_APP_ORIGIN") || nilai("SIGN_PUBLIC_ORIGIN"));
  if (publik && publik !== origin) {
    console.warn(`PERINGATAN: REPORTHUB_URL (${origin}) ≠ origin publik server (${publik}). Samakan di .env server produksi,\n  kalau tidak aplikasi terpasang gagal mengunduh pembaruan.`);
  }
} else {
  delete env.REPORTHUB_URL;
  console.log("REPORTHUB_URL kosong → installer butuh berkas reporthub.json di folder aplikasi.");
}

// --- Server cadangan (opsional): dipakai aplikasi bila server utama tak terjangkau saat dibuka.
const cadangan = nilai("REPORTHUB_URL_CADANGAN");
if (cadangan) {
  if (!env.REPORTHUB_URL) throw new Error("REPORTHUB_URL_CADANGAN butuh REPORTHUB_URL (server utama).");
  const origin = originMurni(cadangan);
  if (!origin) throw new Error(`REPORTHUB_URL_CADANGAN tidak sah: "${cadangan}" — harus origin saja (tanpa path).`);
  if (origin === env.REPORTHUB_URL) throw new Error("REPORTHUB_URL_CADANGAN tidak boleh sama dengan REPORTHUB_URL.");
  env.REPORTHUB_URL_CADANGAN = origin;
  console.log(`Server cadangan: ${origin}`);
} else {
  delete env.REPORTHUB_URL_CADANGAN;
}
const alamatServer = [env.REPORTHUB_URL, env.REPORTHUB_URL_CADANGAN].filter(Boolean);

// --- Pin HTTPS: sidik SHA-256 kunci publik (SPKI) dan/atau sertifikat server.
/** Daftar sidik dari .env (dinormalkan); galat jelas bila tidak sah. */
function daftarSidik(kunci) {
  const daftar = nilai(kunci).split(",").map((p) => p.replace(/[:\s]/g, "").toLowerCase()).filter(Boolean);
  if (daftar.some((p) => !/^[0-9a-f]{64}$/.test(p))) throw new Error(`${kunci} tidak sah — daftar sidik SHA-256 (64 digit hex) dipisah koma.`);
  if (daftar.length && !alamatServer.some((a) => a.startsWith("https://"))) throw new Error(`${kunci} hanya untuk server https://`);
  if (daftar.length) env[kunci] = daftar.join(",");
  else delete env[kunci];
  return daftar;
}
const pinSertifikat = daftarSidik("REPORTHUB_CERT_SHA256");
const pinKunci = daftarSidik("REPORTHUB_KEY_SHA256");
if (pinKunci.length) console.log(`Pin kunci publik: ${pinKunci.length} sidik SHA-256`);
if (pinSertifikat.length) console.log(`Pin sertifikat: ${pinSertifikat.length} sidik SHA-256${pinKunci.length ? "" : " (berubah tiap perpanjangan — pertimbangkan REPORTHUB_KEY_SHA256)"}`);

/** Sidik sertifikat & kunci publik yang sedang disajikan server (tanpa memercayainya — hanya dibaca). */
function sidikServer(origin) {
  const u = new URL(origin);
  return new Promise((selesai) => {
    const s = tls.connect({ host: u.hostname, port: Number(u.port) || 443, servername: net.isIP(u.hostname) ? undefined : u.hostname, rejectUnauthorized: false, timeout: 10_000 }, () => {
      const c = s.getPeerCertificate();
      let kunci = null;
      try {
        const spki = new X509Certificate(c.raw).publicKey.export({ type: "spki", format: "der" });
        kunci = createHash("sha256").update(spki).digest("hex");
      } catch {
        /* sertifikat tak terurai → kunci tak diketahui */
      }
      selesai({ sidik: c?.fingerprint256?.replace(/:/g, "").toLowerCase() ?? null, kunci, dipercaya: s.authorized, alasan: s.authorizationError, berlaku: c?.valid_to });
      s.end();
    });
    s.on("error", (e) => selesai({ galat: e.message }));
    s.on("timeout", () => { s.destroy(); selesai({ galat: "batas waktu" }); });
  });
}
if (process.argv.includes("--cek") || process.argv.includes("--sidik")) {
  const berpin = pinSertifikat.length + pinKunci.length > 0;
  for (const alamat of alamatServer.filter((a) => a.startsWith("https://"))) {
    const s = await sidikServer(alamat);
    if (s.galat) {
      console.warn(`PERINGATAN: ${alamat} tak terbaca (${s.galat}).${alamat === env.REPORTHUB_URL_CADANGAN ? " Wajar bila server cadangan hanya terjangkau dari luar jaringan RS." : ""}`);
      continue;
    }
    console.log(`${alamat}: berlaku s.d. ${s.berlaku}, dipercaya Windows/Node: ${s.dipercaya ? "ya" : `TIDAK (${s.alasan})`}\n  sertifikat SHA-256: ${s.sidik}\n  kunci publik SHA-256: ${s.kunci ?? "-"}`);
    const cocok = pinSertifikat.includes(s.sidik) || (s.kunci && pinKunci.includes(s.kunci));
    if (!s.dipercaya && !berpin) console.warn("  PERINGATAN: tak dipercaya & tanpa pin → aplikasi tidak bisa membuka server ini.\n  Verifikasi sidik kunci di server, lalu isi REPORTHUB_KEY_SHA256 di .env.");
    else if (berpin && !cocok) console.warn("  PERINGATAN: TIDAK cocok dengan pin → aplikasi akan menolak server ini.");
    else if (berpin) console.log(`  Cocok dengan pin ${pinKunci.includes(s.kunci) ? "kunci publik" : "sertifikat"}.`);
  }
}
if (process.argv.includes("--cek") || process.argv.includes("--sidik")) {
  console.log("Pemeriksaan selesai: kunci tanda tangan & alamat server siap; tidak membangun.");
  process.exit(0);
}

console.log(`Membangun AuditTrail RS BOLTIM ${versi} …`);
// Perintah tetap tanpa argumen dari luar (npx di Windows = berkas .cmd → butuh shell).
const build = spawnSync("npx tauri build", { cwd: DESKTOP, env, stdio: "inherit", shell: true });
if (build.status !== 0) process.exit(build.status ?? 1);

const nsis = path.join(DESKTOP, "src-tauri", "target", "release", "bundle", "nsis");
const exe = readdirSync(nsis).find((f) => f.endsWith(`_${versi}_x64-setup.exe`));
if (!exe || !existsSync(path.join(nsis, `${exe}.sig`))) throw new Error(`Installer/tanda tangan ${versi} tidak ditemukan di ${nsis}`);

// Nama berkas tanpa spasi (aman di URL & sesuai pola validasi server).
const berkas = `audittrail-rsboltim_${versi}_x64-setup.exe`;
const keluar = path.join(DESKTOP, "rilis", versi);
mkdirSync(keluar, { recursive: true });
copyFileSync(path.join(nsis, exe), path.join(keluar, berkas));
const manifest = {
  versi,
  ...(catatan ? { catatan } : {}),
  terbit: new Date().toISOString(),
  platform: {
    "windows-x86_64": { berkas, tandaTangan: readFileSync(path.join(nsis, `${exe}.sig`), "utf8").trim() },
  },
};
writeFileSync(path.join(keluar, "rilis.json"), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`\nPaket rilis siap: ${keluar}`);

if (pasangKe) {
  const tujuan = path.join(path.resolve(pasangKe), "desktop");
  mkdirSync(tujuan, { recursive: true });
  copyFileSync(path.join(keluar, berkas), path.join(tujuan, berkas));
  // Manifest terakhir & atomik: klien tak pernah melihat manifest yang menunjuk installer yang belum tersalin.
  const sementara = path.join(tujuan, `rilis.json.${process.pid}.tmp`);
  copyFileSync(path.join(keluar, "rilis.json"), sementara);
  renameSync(sementara, path.join(tujuan, "rilis.json"));
  console.log(`Disalin ke ${tujuan} — aplikasi terpasang akan menawarkan pembaruan saat dibuka.`);
} else {
  console.log("Salin installer LALU rilis.json ke folder storage/desktop/ di server ReportHub.");
}
