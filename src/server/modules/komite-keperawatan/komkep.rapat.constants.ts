/**
 * Kode & label Rapat. Bebas `server-only` (dipakai layar juga).
 * Kode = isi kolom di DB (VARCHAR); label = yang dibaca pengguna.
 */
import type { KelompokProker } from "./komkep.proker.constants";

/** `judul` = judul bawaan formulirnya. Kodenya tidak boleh sama dengan JENIS_DOKUMEN yang labelnya berbeda. */
export const JENIS_RAPAT = {
  RUTIN: { label: "Rutin", judul: "Rapat rutin" },
  PLENO: { label: "Pleno", judul: "Rapat pleno" },
  PROKER: { label: "Program kerja", judul: "Rapat program kerja" },
  TAHUNAN: { label: "Evaluasi tahunan", judul: "Evaluasi tahunan" },
  KHUSUS: { label: "Khusus", judul: "Rapat khusus" },
} as const;
export type JenisRapat = keyof typeof JENIS_RAPAT;
export const DAFTAR_JENIS_RAPAT = Object.keys(JENIS_RAPAT) as JenisRapat[];

export const PENYELENGGARA = {
  KOMITE: "Komite Keperawatan",
  KREDENSIAL: "Subkomite Kredensial",
  MUTU: "Subkomite Mutu Profesi",
  ETIK: "Subkomite Etik dan Disiplin",
} as const;
export type Penyelenggara = keyof typeof PENYELENGGARA;
export const DAFTAR_PENYELENGGARA = Object.keys(PENYELENGGARA) as Penyelenggara[];

/** Subkomite pemilik berkas rapatnya; rapat komite = seluruh komite (null). */
export const kelompokRapat = (p: Penyelenggara): KelompokProker | null => (p === "KOMITE" ? null : p);

/** Keadaan rapat — dihitung (komkep.rapat.aturan.ts), tidak pernah disimpan. */
export const KEADAAN_RAPAT = {
  DIBATALKAN: "Dibatalkan",
  SELESAI: "Selesai",
  PERLU_HASIL: "Perlu hasil",
  TERJADWAL: "Terjadwal",
} as const;
export type KeadaanRapat = keyof typeof KEADAAN_RAPAT;

export const KEHADIRAN = { HADIR: "Hadir", IZIN: "Izin", TIDAK: "Tidak hadir" } as const;
export type Kehadiran = keyof typeof KEHADIRAN;
export const DAFTAR_KEHADIRAN = Object.keys(KEHADIRAN) as Kehadiran[];

export const KEADAAN_TINDAK = { SELESAI: "Selesai", TERLAMBAT: "Terlambat", BERJALAN: "Berjalan" } as const;
export type KeadaanTindak = keyof typeof KEADAAN_TINDAK;

/** Poin L program kerja: tindak lanjut paling lambat sekian bulan sejak rapat, kecuali diisi lain. */
export const TARGET_TINDAK_BULAN = 1;

/** Rapat paling awal yang bisa dicatat. */
export const TANGGAL_RAPAT_AWAL = "2000-01-01";

/** Panjang kolom di DB. Server memotong diam-diam (sql_mode tidak strict) → dicek sebelum menulis. */
export const BATAS_RAPAT = {
  judul: 200,
  tempat: 150,
  nama: 255,
  jabatan: 120,
  pokok: 300,
  pembahasan: 4000,
  keputusan: 2000,
  uraian: 500,
  catatan: 500,
  /** Paling banyak sekali buat (jadwal berulang). */
  berulang: 12,
  peserta: 150,
  agenda: 30,
  tindak: 60,
} as const;
