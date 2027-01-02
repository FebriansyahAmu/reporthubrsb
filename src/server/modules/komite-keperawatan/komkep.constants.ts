/**
 * Kode & label modul Komite Keperawatan. Bebas `server-only` (dipakai layar juga).
 * Kode = isi kolom di DB (VARCHAR); label = yang dibaca pengguna.
 */

export const MODUL_KOMKEP = "komite-keperawatan";
export const MODUL_KOMKEP_TENAGA = "komite-keperawatan.tenaga";
export const MODUL_KOMKEP_PENGATURAN = "komite-keperawatan.pengaturan";
/** Program Kerja dan Rapat, beserta berkasnya. */
export const MODUL_KOMKEP_KEGIATAN = "komite-keperawatan.kegiatan";
/** Kebutuhan pelatihan perawat dan bidan. */
export const MODUL_KOMKEP_PELATIHAN = "komite-keperawatan.pelatihan";
/** Tindakan disiplin, dokumen terbatas, dan rincian kasus etik. */
export const MODUL_KOMKEP_DISIPLIN = "komite-keperawatan.disiplin";

/** SIP berakhir dalam sekian bulan = "Segera berakhir" (PRD §13 K3). */
export const AMBANG_BULAN = 6;
/** Perubahan terbaru yang dimuat di detail satu orang. */
export const BATAS_RIWAYAT = 200;

/** UU 17/2023 Pasal 264 ayat 3: SIP berlaku 5 tahun. */
export const MASA_SIP_TAHUN = 5;

export const PROFESI = { PERAWAT: "Perawat", BIDAN: "Bidan" } as const;
export type Profesi = keyof typeof PROFESI;

export const PENDIDIKAN = { D3: "D III", D4: "D IV", S1: "S1", PROFESI: "Profesi (Ners/Bidan)" } as const;
export type Pendidikan = keyof typeof PENDIDIKAN;

export const KEPEGAWAIAN = { PNS: "PNS", PPPK: "PPPK", PPPK_PW: "PPPK Paruh Waktu", LAINNYA: "Lainnya" } as const;
export type Kepegawaian = keyof typeof KEPEGAWAIAN;

export const STATUS_KERJA = {
  AKTIF: "Bertugas",
  TUGAS_BELAJAR: "Tugas belajar",
  CUTI_PANJANG: "Cuti panjang",
  PINDAH: "Pindah",
  BERHENTI: "Berhenti",
  PENSIUN: "Pensiun",
} as const;
export type StatusKerja = keyof typeof STATUS_KERJA;

export const JENIS_IZIN = { STR: "STR", SIP: "SIP" } as const;
export type JenisIzin = keyof typeof JENIS_IZIN;

export const JENIS_PROSES = { BARU: "SIP baru", PERPANJANGAN: "Perpanjangan" } as const;
export type JenisProses = keyof typeof JENIS_PROSES;

/** Tahap pengurusan SIP, urut dari awal. `BELUM_DIRINCI` = berjalan, tahapnya belum dicatat. */
export const TAHAP_PROSES = {
  BELUM_DIRINCI: "Tahap belum dicatat",
  IJAZAH: "Menunggu ijazah/sertifikat profesi",
  SKP: "Pengumpulan SKP",
  AKUN: "Akun perizinan",
  DIAJUKAN: "Diajukan ke DPMPTSP",
} as const;
export type TahapProses = keyof typeof TAHAP_PROSES;
/** Pengurusan yang sudah selesai. */
export const AKHIR_PROSES = { TERBIT: "Terbit", BATAL: "Dibatalkan" } as const;

/** Penerbit SIP yang umum; isian tetap bebas. DPMPTSP menggantikan Dinas Kesehatan. */
export const PENERBIT_SIP = ["DPMPTSP", "Dinas Kesehatan"] as const;

/** Status kredensialing — dihitung (komkep.aturan.ts), tidak pernah disimpan. Urut tampil. */
export const STATUS_KREDENSIAL = {
  AKTIF: { label: "Aktif", arti: "SIP berlaku dan belum mendekati akhir" },
  SEGERA: { label: "Segera berakhir", arti: "SIP masih berlaku, tetapi sudah waktunya diperpanjang" },
  PENGURUSAN: { label: "Dalam pengurusan", arti: "SIP habis atau belum ada, sedang diurus" },
  KEDALUWARSA: { label: "Kedaluwarsa", arti: "SIP habis dan belum diurus" },
  BELUM_ADA: { label: "Belum ada SIP", arti: "Belum pernah ada SIP dan belum diurus" },
  TIDAK_BERLAKU: { label: "SIP tidak berlaku", arti: "Tanggal SIP belum habis, tetapi tidak boleh dipakai berpraktik" },
  TIDAK_BERTUGAS: { label: "Tidak bertugas", arti: "Tugas belajar, cuti panjang, pindah, berhenti, atau pensiun" },
} as const;
export type StatusKredensial = keyof typeof STATUS_KREDENSIAL;
export const DAFTAR_STATUS = Object.keys(STATUS_KREDENSIAL) as StatusKredensial[];

/** Hal yang perlu dibereskan pada data seseorang — dihitung, tidak disimpan. */
export const TEMUAN_DATA = {
  NIP: { label: "NIP perlu diperbaiki", arti: "Kosong, bukan 18 angka, atau tanggal di dalamnya tidak mungkin" },
  STR: { label: "Nomor STR belum diisi", arti: "STR wajib ada dan berlaku seumur hidup" },
  MASA_SIP: { label: "Masa berlaku SIP lebih dari 5 tahun", arti: "Cocokkan tanggalnya dengan lembar SIP" },
  PENDIDIKAN: { label: "Gelar tidak sesuai pendidikan", arti: "Gelar sarjana, tetapi pendidikan tertulis D III" },
  UNIT: { label: "Belum ditempatkan", arti: "Bertugas, tetapi unitnya belum diisi" },
} as const;
export type TemuanData = keyof typeof TEMUAN_DATA;
export const DAFTAR_TEMUAN = Object.keys(TEMUAN_DATA) as TemuanData[];

export const JENIS_KELAMIN = { L: "Laki-laki", P: "Perempuan" } as const;
export type JenisKelamin = keyof typeof JENIS_KELAMIN;

/** Aksi di komkep_log → kalimat di riwayat perubahan. */
export const AKSI_LOG = {
  IMPOR: "Data dimasukkan lewat impor Excel",
  TAMBAH: "Data ditambahkan",
  UBAH: "Data diubah",
  HAPUS: "Data dihapus",
  PULIHKAN: "Data dipulihkan",
  IZIN_TAMBAH: "dicatat",
  IZIN_UBAH: "diubah",
  IZIN_HAPUS: "dihapus",
  IZIN_PULIHKAN: "dipulihkan",
  BERKAS_UNGGAH: "Berkas SIP diunggah",
  BERKAS_GANTI: "Berkas SIP diganti",
  BERKAS_HAPUS: "Berkas SIP dihapus",
  PROSES_MULAI: "Pengurusan SIP dimulai",
  PROSES_UBAH: "Pengurusan SIP diperbarui",
  PROSES_BATAL: "Pengurusan SIP dibatalkan",
  UNIT_TAMBAH: "Unit ditambahkan",
  UNIT_UBAH: "Unit diubah",
  PENANDATANGAN_UBAH: "Penandatangan diubah",
  DISIPLIN_TAMBAH: "Tindakan disiplin dicatat",
  DISIPLIN_UBAH: "Tindakan disiplin diperbaiki",
  DISIPLIN_SELESAI: "Tindakan disiplin ditandai selesai",
  DISIPLIN_LANJUTKAN: "Tanda selesai tindakan disiplin dibatalkan",
  DISIPLIN_HAPUS: "Tindakan disiplin dihapus",
  DISIPLIN_PULIHKAN: "Tindakan disiplin dipulihkan",
  DISIPLIN_SURAT_UNGGAH: "Surat keputusan diunggah",
  DISIPLIN_SURAT_GANTI: "Surat keputusan diganti",
  DISIPLIN_SURAT_HAPUS: "Surat keputusan dihapus",
} as const;
export type AksiLog = keyof typeof AKSI_LOG;
/** Awalan aksi yang riwayatnya hanya terbaca pemegang izin disiplin. */
export const AWALAN_DISIPLIN = "DISIPLIN_";

/** Panjang kolom di DB. Server memotong diam-diam (sql_mode tidak strict) → dicek sebelum menulis. */
export const BATAS = {
  gelarDepan: 40,
  nama: 150,
  gelarBelakang: 60,
  nip: 30,
  golongan: 60,
  jabatan: 120,
  nomorIzin: 100,
  penerbit: 100,
  kendala: 500,
  catatan: 500,
  alasan: 300,
  namaUnit: 80,
  kelompokUnit: 40,
} as const;

/** Alasan menghapus atau membatalkan: paling sedikit sekian huruf. */
export const ALASAN_MIN = 5;

/** Berkas impor: ukuran & jumlah baris terbanyak. */
export const IMPOR_MAKS_BYTE = 5 * 1024 * 1024;
export const IMPOR_MAKS_BARIS = 1000;
