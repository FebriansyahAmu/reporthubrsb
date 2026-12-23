/**
 * Tipe modul "Laporan Pengunjung Per Pasien".
 *
 * Logika DI-PORT dari stored procedure SIMGOS `laporan.LaporanPengunjungPerpasien`
 * menjadi SELECT read-only + paginasi di aplikasi (SIMGOS TIDAK diubah — HIGH ALERT;
 * SP-nya sendiri bahkan gagal di-CALL via driver: kolom `TGLKELUAR` ganda).
 *
 * Satu baris = satu kunjungan/pendaftaran (GROUP BY pd.NOMOR). Jenis layanan
 * (RJ/IGD/RI) ditentukan `ruangan.JENIS_KUNJUNGAN` (= param LAPORAN). Khusus IGD,
 * "IGD Rawat Jalan" vs "IGD → Rawat Inap" dibedakan dari ada/tidaknya NOPEN rawat
 * inap lanjutan (`master.getNopenIRNA` kosong = rawat jalan / pulang).
 */

/** 0 = semua, 1 = Umum/tanpa asuransi, 2 = BPJS/JKN (referensi JENIS=10). */
export type CaraBayar = 0 | 1 | 2;

/** Jenis layanan = ruangan.JENIS_KUNJUNGAN (referensi JENIS=15): 1 RJ, 2 IGD, 3 RI. */
export type JenisLayanan = 1 | 2 | 3;

/** Tindak lanjut IGD: semua / rawat jalan (pulang) / lanjut rawat inap. */
export type TindakLanjut = "all" | "rajal" | "ranap";

export type PengunjungItem = {
  nopen: string;
  norm: string;
  nama: string;
  jk: "L" | "P";
  /** Umur (tahun) saat registrasi. */
  umur: number;
  /** true = pasien baru (kunjungan pertama = tanggal daftar RM). */
  baru: boolean;
  /** Tanggal registrasi (ISO). */
  tglReg: string;
  /** Tanggal masuk/diterima (ISO) | null. */
  tglMasuk: string | null;
  /** Tanggal keluar (ISO) | null. */
  tglKeluar: string | null;
  /** Unit/ruangan pelayanan. */
  unit: string;
  /** Cara bayar (deskripsi), mis. "BPJS / JKN". */
  caraBayar: string;
  dokter: string;
  /** IGD: NOPEN rawat inap lanjutan (null/"" = IGD rawat jalan). */
  nopenRi: string | null;
  /** IGD: klasifikasi tindak lanjut. */
  tindakLanjut: "rajal" | "ranap" | null;
};

/** Rata-rata kunjungan per hari beserta pembaginya. */
export type RataHarian = {
  /** Kunjungan ÷ hari, 2 desimal; null bila belum ada hari yang bisa dibagi. */
  nilai: number | null;
  hari: number;
  /** "buka" = hari yang ada kunjungan rawat jalannya; "kalender" = semua hari (IGD & rawat inap). */
  dasar: "buka" | "kalender";
};

export type PengunjungSummary = {
  total: number;
  baru: number;
  lama: number;
  lk: number;
  pr: number;
  /** IGD saja: jumlah "IGD Rawat Jalan". */
  igdRajal: number | null;
  /** IGD saja: jumlah "IGD → Rawat Inap". */
  igdRanap: number | null;
  rataHarian: RataHarian;
};

export type PengunjungMeta = { page: number; pageSize: number; total: number; totalPages: number };

export type PengunjungResult = {
  data: PengunjungItem[];
  meta: PengunjungMeta;
  summary: PengunjungSummary;
  jenis: JenisLayanan;
  caraBayar: CaraBayar;
  tindak: TindakLanjut;
  ruangan: string;
  periode: { from: string; to: string };
  updatedAt: string; // ISO
};

/* -------------------------------------------------- Analisis per DPJP (tab) */

/** Statistik satu DPJP atas filter aktif. */
export type DpjpItem = {
  /** NIP pegawai (null = pendaftaran tanpa DPJP tujuan). */
  nip: string | null;
  dokter: string;
  /** Jumlah kunjungan/pendaftaran. */
  kunjungan: number;
  /** Pasien unik (DISTINCT NORM). */
  pasien: number;
  /** Pasien baru (kunjungan pertama = tanggal daftar RM). */
  baru: number;
  /** Hari praktik = jumlah tanggal berbeda dengan ≥1 kunjungan. */
  hariPraktik: number;
  /** Rata-rata kunjungan per pasien (kunjungan ÷ pasien), 2 desimal. */
  perPasien: number;
  /** Rata-rata kunjungan per hari praktik (kunjungan ÷ hari), 2 desimal. */
  perHari: number;
  /** Porsi kunjungan DPJP ini thd total (0–100, 1 desimal). */
  pctKunjungan: number;
};

/** Ringkasan global tab Analisis per DPJP (denominator dari agregat global). */
export type DpjpSummary = {
  /** Jumlah DPJP berbeda (termasuk "Tanpa DPJP" bila ada). */
  totalDpjp: number;
  totalKunjungan: number;
  /** Pasien unik lintas-DPJP (DISTINCT NORM global, bukan jumlah per-DPJP). */
  totalPasien: number;
  /** Hari aktif (tanggal berbeda dengan ≥1 kunjungan) di periode. */
  hariAktif: number;
  /** Rata-rata kunjungan per DPJP (total ÷ jumlah DPJP), 2 desimal. */
  rataKunjunganPerDpjp: number;
  /** Rata-rata kunjungan per pasien global (total ÷ pasien unik), 2 desimal. */
  rataPerPasien: number;
  /** DPJP dengan kunjungan terbanyak. */
  terbanyak: { dokter: string; kunjungan: number } | null;
};

export type DpjpResult = {
  data: DpjpItem[];
  summary: DpjpSummary;
  jenis: JenisLayanan;
  caraBayar: CaraBayar;
  tindak: TindakLanjut;
  ruangan: string;
  periode: { from: string; to: string };
  updatedAt: string; // ISO
};

/** Filter tervalidasi yang dipakai DAL. */
export type PengunjungFilter = {
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
  jenis: JenisLayanan;
  /** Prefix ID ruangan (9-digit) atau "" = semua ruangan pada jenis ini. */
  ruangan: string;
  caraBayar: CaraBayar;
  tindak: TindakLanjut;
  page: number;
  pageSize: number;
};

/** Opsi ruangan untuk selektor (per jenis layanan). */
export type RuanganOption = { id: string; nama: string; jenis: JenisLayanan };
