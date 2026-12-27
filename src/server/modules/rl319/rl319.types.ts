/** Tipe laporan **RL 3.19 (SIRS 6) — Cara Bayar**. Data agregat, tanpa identitas pasien. */
import type { SatuanPeriode } from "@/server/modules/rl32/rl32.periode";
import type { InstansiRl35 } from "@/server/modules/rl35/rl35.types";
import type { ButirRl319, KunciNilai } from "./rl319.constants";

/**
 * keluar = pasien rawat inap keluar hidup + mati; lama = jumlah lama dirawat (hari);
 * rj = pasien rawat jalan = lab + rad + lain.
 */
export type NilaiRl319 = Record<KunciNilai, number>;

/**
 * terpetakan = ditetapkan petugas; bawaan = memakai saran dari nama cara bayar;
 * dikecualikan = sengaja tidak dilaporkan; belum = tanpa pemetaan dan tanpa saran.
 */
export type StatusPeta = "terpetakan" | "bawaan" | "dikecualikan" | "belum";

/** Cara bayar SIMGOS (`master.referensi` JENIS 10). */
export type PenjaminRow = { id: number; nama: string; aktif: boolean };

/** Pemetaan tersimpan: ID cara bayar → ID baris; null = tidak dilaporkan. */
export type PetaTersimpan = ReadonlyMap<number, number | null>;

/** Pasien rawat jalan (termasuk IGD & penunjang) per cara bayar × ruang tujuan × bulan. */
export type AgregatJalan = {
  penjamin: number;
  ruangan: string;
  nama: string;
  /** `master.ruangan.JENIS_KUNJUNGAN`. */
  jenis: number;
  /** "YYYY-MM" */
  bulan: string;
  /** Pasien kemudian dirawat inap. */
  lanjut: boolean;
  n: number;
  /** Yang juga punya kunjungan laboratorium / radiologi pada pendaftaran yang sama. */
  lab: number;
  rad: number;
  /** Yang punya lebih dari satu cara bayar. */
  ganda: number;
};

/** Pasien rawat inap yang keluar per cara bayar × ruang terakhir × bulan keluar. */
export type AgregatInap = { penjamin: number; ruangan: string; nama: string; bulan: string; keluar: number; lama: number; ganda: number };

export type BarisRl319 = ButirRl319 & {
  nilai: NilaiRl319;
  /** Nama cara bayar SIMGOS yang masuk ke baris ini. */
  sumber: string[];
};

export type PenjaminRl319 = { id: number; nama: string; aktif: boolean; status: StatusPeta; rlId: number | null; nilai: NilaiRl319 };

export type UnitRl319 = { id: string; nama: string; layanan: "Rawat Inap" | "Rawat Jalan"; nilai: NilaiRl319 };

export type CatatanRl319 = {
  /** Pasien IGD yang lanjut rawat inap: tidak dihitung di rawat jalan. */
  igdLanjut: number;
  /** Pasien poliklinik yang lanjut rawat inap: tetap dihitung (aturan SP). */
  poliLanjut: number;
  /** Pasien di kolom Lain-lain yang juga diperiksa di laboratorium / radiologi. */
  labRujukan: number;
  radRujukan: number;
  ganda: number;
};

export type Rl319Result = {
  periode: { from: string; to: string; berjalan: boolean };
  judulPeriode: string;
  satuan: SatuanPeriode;
  instansi: InstansiRl35 | null;
  baris: BarisRl319[];
  total: NilaiRl319;
  /** Unit penyumbang; jumlahnya = `total`. */
  unit: UnitRl319[];
  /** Total per bulan kalender pada periode. */
  perBulan: { bulan: string; nilai: NilaiRl319 }[];
  penjamin: PenjaminRl319[];
  catatan: CatatanRl319;
  /** false = tabel pemetaan belum dibuat (migrasi belum dijalankan): memakai pemetaan bawaan. */
  petaSiap: boolean;
  updatedAt: string;
};

/** Satu cara bayar di panel pemetaan. */
export type ItemPeta = {
  id: number;
  nama: string;
  aktif: boolean;
  status: StatusPeta;
  rlId: number | null;
  saran: number | null;
  /** Pasien (rawat jalan + rawat inap keluar) setahun terakhir. */
  pemakaian: number;
  diubahOleh: string | null;
  diubahAt: string | null;
};
export type DaftarPemetaanRl319 = { siap: boolean; penjamin: ItemPeta[] };
