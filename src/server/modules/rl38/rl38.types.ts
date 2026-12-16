/**
 * Tipe laporan **RL 3.8 (SIRS 6) — Laboratorium**. Jumlah dihitung dari tindakan
 * di ruang laboratorium dan rata-rata dari angka hasilnya (SIMGOS, READ-ONLY),
 * dikelompokkan memakai pemetaan di DB aplikasi.
 */
import type { SatuanPeriode } from "@/server/modules/rl32/rl32.periode";
import type { InstansiRl35 } from "@/server/modules/rl35/rl35.types";
import type { ButirRl38, SaranRl38 } from "./rl38.constants";

/**
 * terpetakan = ditetapkan petugas; bawaan = memakai saran dari nama (bisa juga
 * "tidak dilaporkan"); dikecualikan = ditetapkan tidak dilaporkan; belum = tanpa
 * pemetaan & tanpa saran.
 */
export type StatusPeta = "terpetakan" | "bawaan" | "dikecualikan" | "belum";

/** Satu tindakan lab master SIMGOS + parameter hasilnya yang aktif. */
export type TindakanLab = { id: number; nama: string; aktif: boolean; parameter: { id: number; nama: string }[] };

/** Cacah tindakan per jenis kelamin. P = JENIS_KELAMIN ≠ 1 (sama dengan SP). */
export type BarisTindakan = { tindakan: number; diLab: boolean; lk: boolean; n: number; tanpaHasil: number };

/** Satu nilai hasil unik (teks mentah) pada satu parameter & jenis kelamin. */
export type BarisHasil = { parameter: number; lk: boolean; hasil: string; n: number };

/** Satu baris pemetaan tersimpan (DB aplikasi). `rlId` null = tidak dilaporkan. */
export type PetaTersimpan = { tindakanId: number; parameterId: number; rlId: number | null };

export type NilaiRl38 = {
  lk: number;
  pr: number;
  /** Rata-rata angka hasil (2 desimal); null = baris tanpa rata-rata atau belum ada angka. */
  rataLk: number | null;
  rataPr: number | null;
  /** Banyaknya angka hasil pembentuk rata-rata. */
  nRataLk: number;
  nRataPr: number;
};

export type BarisRl38 = ButirRl38 & {
  nilai: NilaiRl38;
  /** Baris ini mengisi kolom rata-rata (satu zat, hasil angka). */
  berRata: boolean;
  /** Tindakan SIMGOS penyumbang pada periode. */
  tindakan: string[];
};

export type TindakanRl38 = {
  id: number;
  nama: string;
  lk: number;
  pr: number;
  tanpaHasil: number;
  /** Dicatat di luar ruang lab (IGD/bangsal) — tidak dihitung. */
  luarLab: number;
  status: "dilaporkan" | "tidakDilaporkan" | "belum";
  /** Baris RL yang menerima tindakan ini. */
  baris: { id: number; kode: string; nama: string }[];
};

/** Nilai hasil yang perlu diperiksa di SIMGOS. Tanpa identitas pasien. */
export type HasilPeriksa = {
  parameterId: number;
  /** "1.1 Kadar Hemoglobin" */
  baris: string;
  parameter: string;
  hasil: string;
  alasan: "kisaran" | "bukanAngka";
  n: number;
  /** Contoh lokasi: nomor kunjungan lab + waktu tindakan. */
  lokasi: { kunjungan: string; waktu: string }[];
};

export type Rl38Hitung = {
  baris: BarisRl38[];
  tindakan: TindakanRl38[];
  /** Tindakan di ruang lab pada periode (semua, termasuk yang tak dilaporkan). */
  total: { lk: number; pr: number };
  tanpaHasil: number;
  luarLab: number;
  periksa: HasilPeriksa[];
};

export type Rl38Result = Rl38Hitung & {
  periode: { from: string; to: string; berjalan: boolean };
  judulPeriode: string;
  satuan: SatuanPeriode;
  instansi: InstansiRl35 | null;
  updatedAt: string;
};

/** Satu unit pemetaan: parameter hasil, atau seluruh tindakan (parameterId 0). */
export type UnitPemetaan = {
  parameterId: number;
  nama: string | null;
  status: StatusPeta;
  /** Baris RL efektif; null = tidak dilaporkan / belum. */
  rlId: number | null;
  saran: SaranRl38;
  /** Tindakan/parameter sudah tak aktif di SIMGOS → hanya bisa dikosongkan. */
  usang: boolean;
  diubahOleh: string | null;
  diubahAt: string | null;
};

export type TindakanPemetaan = {
  id: number;
  nama: string;
  aktif: boolean;
  /** Tindakan di ruang lab 12 bulan terakhir. */
  pemakaian: number;
  unit: UnitPemetaan[];
};
export type DaftarPemetaanRl38 = { tindakan: TindakanPemetaan[] };
