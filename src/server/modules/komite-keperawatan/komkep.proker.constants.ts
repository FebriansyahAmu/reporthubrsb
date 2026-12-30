/**
 * Kode & label Program Kerja dan Dokumen. Bebas `server-only` (dipakai layar juga).
 * Kode = isi kolom di DB (VARCHAR); label = yang dibaca pengguna.
 */

/** Urut tampil. `singkat` untuk ruang sempit. */
export const KELOMPOK_PROKER = {
  UMUM: { label: "Umum", singkat: "Umum" },
  KREDENSIAL: { label: "Subkomite Kredensial", singkat: "Kredensial" },
  MUTU: { label: "Subkomite Mutu Profesi", singkat: "Mutu Profesi" },
  ETIK: { label: "Subkomite Etik dan Disiplin", singkat: "Etik dan Disiplin" },
} as const;
export type KelompokProker = keyof typeof KELOMPOK_PROKER;
export const DAFTAR_KELOMPOK = Object.keys(KELOMPOK_PROKER) as KelompokProker[];

/** Keadaan satu jadwal — dihitung (komkep.proker.aturan.ts), tidak pernah disimpan. */
export const KEADAAN_JADWAL = {
  SELESAI: { label: "Selesai", arti: "Sudah dilaksanakan" },
  NIHIL: { label: "Nihil", arti: "Tidak ada kasus pada bulan itu, dihitung terlaksana" },
  BULAN_INI: { label: "Bulan ini", arti: "Dijadwalkan pada bulan berjalan" },
  TERLEWAT: { label: "Terlewat", arti: "Bulannya sudah lewat, pelaksanaannya belum dicatat" },
  DIRENCANAKAN: { label: "Direncanakan", arti: "Bulannya belum tiba" },
  TIDAK: { label: "Tidak dilaksanakan", arti: "Diputuskan tidak dilaksanakan tahun ini" },
} as const;
export type KeadaanJadwal = keyof typeof KEADAAN_JADWAL;
export const DAFTAR_KEADAAN = Object.keys(KEADAAN_JADWAL) as KeadaanJadwal[];

/** Yang dipilih pengguna saat mencatat pelaksanaan. */
export const CATATAN_PELAKSANAAN = {
  BELUM: "Belum dilaksanakan",
  SELESAI: "Sudah dilaksanakan",
  NIHIL: "Tidak ada kasus (nihil)",
  TIDAK: "Tidak dilaksanakan",
} as const;
export type CatatanPelaksanaan = keyof typeof CATATAN_PELAKSANAAN;

export const JENIS_DOKUMEN = {
  SK: "SK",
  SURAT: "Surat",
  PROKER: "Program kerja",
  LAPORAN: "Laporan kegiatan",
  EVALUASI: "Laporan evaluasi",
  UNDANGAN: "Undangan",
  HADIR: "Daftar hadir",
  MATERI: "Materi",
  FOTO: "Foto",
  NOTULA: "Notula",
  LAINNYA: "Lainnya",
} as const;
export type JenisDokumen = keyof typeof JENIS_DOKUMEN;
export const DAFTAR_JENIS_DOKUMEN = Object.keys(JENIS_DOKUMEN) as JenisDokumen[];

/** Jenis yang nomornya wajib diisi. */
export const JENIS_BERNOMOR: readonly JenisDokumen[] = ["SK", "SURAT"];

/** Tempat asal dokumen ("" = berdiri sendiri) dan jenis yang bisa diunggah di sana. */
export const JENIS_PER_TAUTAN = {
  "": ["SK", "SURAT", "LAPORAN", "UNDANGAN", "HADIR", "MATERI", "FOTO", "NOTULA", "LAINNYA"],
  PROKER: ["SK", "PROKER", "SURAT", "LAINNYA"],
  JADWAL: ["UNDANGAN", "HADIR", "MATERI", "FOTO", "LAPORAN", "SK", "SURAT", "NOTULA", "LAINNYA"],
  EVALUASI: ["EVALUASI", "SURAT", "LAINNYA"],
  RAPAT: ["UNDANGAN", "HADIR", "NOTULA", "MATERI", "FOTO", "LAINNYA"],
} as const satisfies Record<string, readonly JenisDokumen[]>;
export type TautanDokumen = keyof typeof JENIS_PER_TAUTAN;

/** Kelengkapan tiap kegiatan (Poin O.1), urut pengerjaannya. */
export const KELENGKAPAN: readonly JenisDokumen[] = ["UNDANGAN", "HADIR", "MATERI", "FOTO", "LAPORAN"];

/** Poin L: 80% program tiap subkomite terlaksana. */
export const TARGET_PERSEN = 80;
/** Poin O.2: laporan kegiatan paling lambat sekian hari setelah kegiatan. */
export const BATAS_LAPORAN_HARI = 7;
/** Laporan evaluasi paling lambat tanggal sekian bulan berikutnya (K16). */
export const BATAS_EVALUASI_TANGGAL = 7;

/** Tahun pertama yang punya program kerja di aplikasi. */
export const TAHUN_PROKER_AWAL = 2026;

/** Panjang kolom di DB. Server memotong diam-diam (sql_mode tidak strict) → dicek sebelum menulis. */
export const BATAS_PROKER = {
  nama: 300,
  keterangan: 500,
  hasil: 500,
  judul: 200,
  nomor: 100,
  kegiatanPerTahun: 100,
  dokumenPerTautan: 20,
} as const;

/** Aksi di komkep_kegiatan_log → judul di riwayat. Awalannya = kolom `objek`. */
export const AKSI_KEGIATAN = {
  PROKER_BUAT: "Program kerja dibuat",
  PROKER_UBAH: "Penetapan atau target diubah",
  PROKER_TETAPKAN: "Program kerja ditetapkan",
  KEGIATAN_TAMBAH: "Kegiatan ditambahkan",
  KEGIATAN_UBAH: "Kegiatan diubah",
  KEGIATAN_HAPUS: "Kegiatan dihapus",
  JADWAL_CATAT: "Pelaksanaan dicatat",
  JADWAL_RAPAT: "Dihubungkan ke rapat",
  JADWAL_LEPAS: "Hubungan ke rapat dilepas",
  DOKUMEN_UNGGAH: "Dokumen diunggah",
  DOKUMEN_GANTI: "Laporan diganti",
  DOKUMEN_UBAH: "Keterangan dokumen diubah",
  DOKUMEN_HAPUS: "Dokumen dihapus",
  DOKUMEN_PULIHKAN: "Dokumen dipulihkan",
  RAPAT_BUAT: "Rapat dijadwalkan",
  RAPAT_UBAH: "Jadwal rapat diubah",
  RAPAT_BATAL: "Rapat dibatalkan",
  RAPAT_PESERTA: "Peserta diubah",
  RAPAT_HASIL: "Hasil rapat disimpan",
  RAPAT_KEGIATAN: "Hubungan ke program kerja diubah",
  RAPAT_TETAPKAN: "Notula ditetapkan",
  RAPAT_BUKA: "Notula dibuka kembali",
  RAPAT_TINDAK: "Tindak lanjut diperbarui",
  PELATIHAN_TAMBAH: "Pelatihan ditambahkan",
  PELATIHAN_UBAH: "Pelatihan diubah",
  PELATIHAN_HAPUS: "Pelatihan dihapus",
  PESERTA_TAMBAH: "Peserta ditambahkan",
  PESERTA_UBAH: "Peserta diperbarui",
  PESERTA_HAPUS: "Peserta dikeluarkan",
} as const;
export type AksiKegiatan = keyof typeof AKSI_KEGIATAN;
