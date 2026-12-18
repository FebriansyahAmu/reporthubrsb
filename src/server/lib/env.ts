/**
 * Akses environment terpusat & tervalidasi. Kredensial DB HANYA dibaca di
 * server (file ini tidak boleh diimport komponen client).
 *
 * Catatan: variabel bersifat OPSIONAL agar aplikasi tetap jalan dengan data
 * mock ketika SIMGOS belum dikonfigurasi (mis. saat pengembangan UI). Service
 * yang memutuskan memakai DB atau fallback mock lewat `isSimgosConfigured()`.
 */
import "server-only";

export const env = {
  DATABASE_URL_SIMGOS: process.env.DATABASE_URL_SIMGOS,
  DATABASE_URL_APP: process.env.DATABASE_URL_APP,
  SIMGOS_DEFAULT_DB: process.env.SIMGOS_DEFAULT_DB,
  /** Base URL webservice report SIMGOS (JasperReports). Opsional — default
   *  mengikuti host DATABASE_URL_SIMGOS di path `/webservice`. */
  SIMGOS_REPORT_URL: process.env.SIMGOS_REPORT_URL,
  /** Tulis-balik RM.04 Triase → SIMGOS `medicalrecord.triage`. Bawaan AKTIF; "0"/"false"/"off" = matikan. */
  FORM_RM_TRIASE_TULIS_SIMRS: process.env.FORM_RM_TRIASE_TULIS_SIMRS,
  FORM_RM_TRIASE_OLEH_BAWAAN: process.env.FORM_RM_TRIASE_OLEH_BAWAAN,
} as const;

/** Sakelar pemati tulis-balik triase ke SIMGOS (tanpa ubah kode / rilis ulang). */
export function tulisTriaseSimrsAktif(): boolean {
  const v = env.FORM_RM_TRIASE_TULIS_SIMRS?.trim().toLowerCase();
  return !(v === "0" || v === "false" || v === "off");
}

/**
 * ID `aplikasi.pengguna` SIMGOS cadangan untuk kolom `OLEH` triase yang dibuat
 * Form RM bila akun pemfinal tak terhubung ke pengguna SIMGOS. Null = tanpa
 * cadangan (triase tak dibuat, layar memberi tahu).
 */
export function penggunaTriaseBawaan(): number | null {
  const n = Number(env.FORM_RM_TRIASE_OLEH_BAWAAN?.trim());
  return Number.isInteger(n) && n > 0 && n <= 32767 ? n : null;
}

/** True bila koneksi SIMGOS read-only tersedia. */
export function isSimgosConfigured(): boolean {
  return !!env.DATABASE_URL_SIMGOS && env.DATABASE_URL_SIMGOS.trim() !== "";
}

/**
 * Base URL webservice report SIMGOS (mis. `http://10.202.1.5/webservice`).
 * Prioritas: SIMGOS_REPORT_URL → host dari DATABASE_URL_SIMGOS + `/webservice`.
 */
export function getSimgosReportBase(): string | null {
  const explicit = env.SIMGOS_REPORT_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const dbUrl = env.DATABASE_URL_SIMGOS;
  if (dbUrl && dbUrl.trim() !== "") {
    try {
      return `http://${new URL(dbUrl).hostname}/webservice`;
    } catch {
      return null;
    }
  }
  return null;
}

/** Ambil URL SIMGOS atau lempar bila diminta padahal belum dikonfigurasi. */
export function requireSimgosUrl(): string {
  const url = env.DATABASE_URL_SIMGOS;
  if (!url || url.trim() === "") {
    throw new Error(
      "DATABASE_URL_SIMGOS belum di-set. Salin .env.example ke .env dan isi kredensial read-only.",
    );
  }
  return url;
}
