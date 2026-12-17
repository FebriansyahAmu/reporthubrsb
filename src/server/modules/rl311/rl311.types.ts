/**
 * Tipe laporan **RL 3.11 (SIRS 6) — Gigi dan Mulut**. Angka dari tindakan dan
 * diagnosa kunjungan Poliklinik Gigi (SIMGOS, READ-ONLY), dikelompokkan dengan
 * pemetaan bawaan + pemetaan petugas di DB aplikasi.
 */
import type { SatuanPeriode } from "@/server/modules/rl32/rl32.periode";
import type { InstansiRl35 } from "@/server/modules/rl35/rl35.types";
import type { ButirRl311, SumberPeta } from "./rl311.constants";

/**
 * terpetakan = ditetapkan petugas; bawaan = saran dari nama/kode (bisa juga
 * tidak dilaporkan); dikecualikan = ditetapkan tidak dilaporkan; belum =
 * tindakan gigi tanpa saran dan tanpa pemetaan (tidak terhitung).
 */
export type StatusPeta = "terpetakan" | "bawaan" | "dikecualikan" | "belum";

/** Satu tindakan master SIMGOS. */
export type TindakanMaster = { id: number; nama: string; jenis: number; aktif: boolean };

/** Satu tindakan yang dicatat di ruang gigi. `nopen` hanya pengelompok, tak keluar dari server. */
export type CatatanTindakan = { nopen: string; tindakan: number; bulan: string };

/** Satu kode diagnosa pada satu kunjungan ruang gigi (per NOPEN). */
export type CatatanDiagnosa = { nopen: string; kode: string; bulan: string };

/** Pemetaan tersimpan: kunci `sumber:kode` → baris RL (null = tidak dilaporkan). */
export type PetaTersimpan = ReadonlyMap<string, number | null>;

export type PetaEfektif = { rlId: number | null; status: StatusPeta; saran: number | "abaikan" | null };

/** Satu tindakan/diagnosa yang dipakai pada periode, beserta barisnya. */
export type SumberRl311 = {
  sumber: SumberPeta;
  kode: string;
  nama: string;
  rlId: number | null;
  status: StatusPeta;
  /** Tindakan: banyaknya tindakan di ruang gigi. Diagnosa: banyaknya kunjungan. */
  n: number;
  /** Diagnosa: kunjungan yang tidak dihitung karena ditangani dengan tindakan operatif. */
  gugur: number;
  /** Tindakan: dicatat di ruang selain poliklinik gigi (tidak dihitung). */
  luar: number;
};

export type BarisRl311 = ButirRl311 & {
  jumlah: number;
  dariTindakan: number;
  dariDiagnosa: number;
  /** Selaras `Rl311Result.bulan`. */
  perBulan: number[];
  /** Penyumbang angka, terbanyak dulu. */
  sumber: { sumber: SumberPeta; kode: string; nama: string; n: number }[];
};

export type Rl311Hitung = {
  baris: BarisRl311[];
  total: number;
  /** Bulan pada periode, "YYYY-MM". */
  bulan: string[];
  totalPerBulan: number[];
  tindakan: SumberRl311[];
  diagnosa: SumberRl311[];
  /** Kunjungan (NOPEN) poliklinik gigi pada periode. */
  kunjungan: number;
  /** Tindakan gigi yang dicatat di ruang lain (tidak dihitung). */
  luar: number;
};

export type Rl311Result = Rl311Hitung & {
  periode: { from: string; to: string; berjalan: boolean };
  judulPeriode: string;
  satuan: SatuanPeriode;
  instansi: InstansiRl35 | null;
  ruang: { id: string; nama: string }[];
  /** false = tabel pemetaan belum dibuat di DB aplikasi; laporan memakai pemetaan bawaan. */
  petaSiap: boolean;
  updatedAt: string;
};

/** Satu baris panel pemetaan. */
export type ItemPeta = {
  sumber: SumberPeta;
  kode: string;
  nama: string;
  aktif: boolean;
  /** Tindakan: banyaknya di ruang gigi; diagnosa: kunjungan — 12 bulan terakhir. */
  pemakaian: number;
  diubahOleh: string | null;
  diubahAt: string | null;
} & PetaEfektif;

export type DaftarPemetaanRl311 = { siap: boolean; tindakan: ItemPeta[]; diagnosa: ItemPeta[] };
