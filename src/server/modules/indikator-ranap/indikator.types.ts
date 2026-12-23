/** Tipe laporan indikator rawat inap (RL 1.2 & RL 3.1). Data agregat, tanpa identitas pasien. */
import type { InstansiRl35 } from "@/server/modules/rl35/rl35.types";
import type { JenisLaporan, KelompokId, KunciIndikator, MetodeHp, SumberTt } from "./indikator.constants";

/** Satu kunjungan rawat inap di satu ruang. Tanggal "YYYY-MM-DD". */
export type LegRanap = {
  ruangan: string;
  masuk: string;
  /** null = masih dirawat. */
  keluar: string | null;
  /** Keluar karena pindah ruang (ada kunjungan lanjutan dari mutasinya), bukan pulang. */
  pindah: boolean;
  /** Cara keluar SIMGOS (6 meninggal, 7 DOA); null = tidak ada catatan pulang. */
  cara: number | null;
  /** Jam dari pendaftaran sampai pulang. */
  jam: number | null;
  /** false = bed ekstra/transit atau tanpa bed: hari perawatannya tidak masuk RL 3.2. */
  bedRl32: boolean;
};

/** Angka pembentuk indikator. */
export type Dasar = {
  /** Rata-rata tempat tidur per hari pada periode (= jumlah TT bila tidak berubah). */
  tempatTidur: number;
  /** Σ (tempat tidur × hari). */
  hariTempatTidur: number;
  hari: number;
  /** Kunjungan rawat inap yang beririsan dengan periode. */
  dirawat: number;
  hariPerawatan: number;
  lamaDirawat: number;
  /** Pasien keluar hidup + mati (tanpa pindah ruang). */
  keluar: number;
  mati: number;
  matiLebih48: number;
  dipindahkan: number;
};

/** null = tidak bisa dihitung (tidak ada pasien keluar atau tidak ada tempat tidur). */
export type NilaiIndikator = Record<KunciIndikator, number | null>;

export type BarisKelompok = { id: KelompokId; kode: string; nama: string; dasar: Dasar; nilai: NilaiIndikator };

export type BarisRuangan = {
  id: string;
  nama: string;
  aktif: boolean;
  kelompok: KelompokId;
  /** true = kelompok ditebak dari nama karena ruang belum dipetakan di RL 3.2. */
  tebakan: boolean;
  sumberTt: SumberTt;
  dasar: Dasar;
  nilai: NilaiIndikator;
};

export type RuangIndikator = Pick<BarisRuangan, "id" | "nama" | "aktif" | "tebakan"> & {
  /** null = sengaja tidak dilaporkan (pemetaan RL 3.2). */
  kelompok: KelompokId | null;
};

export type TitikPeriode = {
  /** "YYYY" atau "YYYY-MM". */
  kunci: string;
  dasar: Dasar;
  nilai: NilaiIndikator;
  /** Rata-rata kunjungan rawat jalan + IGD per hari; hanya RL 1.2. */
  kunjunganPerHari: number | null;
};

export type CatatanData = {
  /** Pasien keluar tanpa catatan cara pulang: dihitung keluar hidup. */
  tanpaCaraPulang: number;
  /** Hari perawatan di bed ekstra/transit atau tanpa bed: dihitung di sini, tidak di RL 3.2. */
  hariDiLuarRl32: number;
  /** Ada pasien tetapi tempat tidurnya 0: BOR, BTO, dan TOI tidak bisa dihitung. */
  tanpaTempatTidur: string[];
  /** Ruang yang sengaja tidak dilaporkan di RL 3.2 tetapi ada pasiennya. */
  dikecualikan: string[];
  /** Ruang belum dipetakan di RL 3.2: kelompoknya ditebak dari nama. */
  tebakan: string[];
};

export type IndikatorResult = {
  jenis: JenisLaporan;
  metode: MetodeHp;
  /** `sampai` = hari terakhir yang dihitung (tidak melewati hari ini). */
  periode: { from: string; to: string; sampai: string; hari: number; berjalan: boolean };
  satuan: "bulan" | "tahun";
  judulPeriode: string;
  instansi: InstansiRl35 | null;
  kelompok: BarisKelompok[];
  /** Baris 77: rata-rata nilai kelompok yang terisi. */
  rataRata: NilaiIndikator;
  /** Seluruh rumah sakit (bukan rata-rata kelompok). */
  total: { dasar: Dasar; nilai: NilaiIndikator; kunjunganPerHari: number | null };
  ruangan: BarisRuangan[];
  /** Tiga tahun terakhir (RL 1.2 tahunan) atau periode terpilih saja; terbaru dulu. */
  formulirRl12: TitikPeriode[];
  /** Per bulan pada tahun terpilih, s.d. bulan berjalan. */
  tren: TitikPeriode[];
  catatan: CatatanData;
  /** false = tabel jumlah tempat tidur belum dibuat di DB aplikasi. */
  ttSiap: boolean;
  updatedAt: string;
};

/** Jumlah TT ditetapkan petugas, berlaku mulai awal bulan; `jumlah` null = kembali ikut SIMGOS. */
export type TetapanTt = {
  ruanganId: string;
  /** "YYYY-MM". */
  mulai: string;
  jumlah: number | null;
  keterangan: string | null;
  oleh: string | null;
  at: string;
};

export type BedMaster = { reguler: number; lain: { label: string; n: number }[] };

/** Satu ruang di panel tempat tidur, keadaan pada `bulan`. */
export type ItemTt = {
  id: string;
  nama: string;
  aktif: boolean;
  kelompok: KelompokId | null;
  /** Jumlah bila tidak ditetapkan. */
  bawaan: { jumlah: number; sumber: Exclude<SumberTt, "tetapan"> };
  master: BedMaster;
  tetapan: { jumlah: number; mulai: string; keterangan: string | null; oleh: string | null; at: string } | null;
  /** Perubahan setelah bulan ini, bila ada. */
  berikutnya: { mulai: string; jumlah: number | null } | null;
};

export type DaftarTt = { siap: boolean; bulan: string; ruangan: ItemTt[] };
