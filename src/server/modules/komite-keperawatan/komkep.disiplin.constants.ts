/**
 * Kode & label tindakan disiplin (PRD Laporan §7.3). Bebas `server-only` (dipakai layar juga).
 * Kode = isi kolom di DB (VARCHAR); label = yang dibaca pengguna.
 */

export const JALUR_DISIPLIN = {
  KEPEGAWAIAN: "Kepegawaian",
  RS: "Profesi: rumah sakit",
  MDP: "Profesi: MDP",
} as const;
export type JalurDisiplin = keyof typeof JALUR_DISIPLIN;

export const TINGKAT_DISIPLIN = { RINGAN: "Ringan", SEDANG: "Sedang", BERAT: "Berat" } as const;
export type TingkatDisiplin = keyof typeof TINGKAT_DISIPLIN;

/** Berapa lama tindakannya berlaku. */
export const MASA_TINDAKAN = {
  SEKALI: "Sekali",
  BERJANGKA: "Sampai tanggal tertentu",
  MENETAP: "Menetap",
} as const;
export type MasaTindakan = keyof typeof MASA_TINDAKAN;

/** Kategori pelanggaran, untuk rekap (K8). */
export const KATEGORI_PELANGGARAN = {
  KEHADIRAN: "Kehadiran dan jam kerja",
  ETIK: "Etik dan perilaku",
  STANDAR: "Standar atau prosedur asuhan",
  KERAHASIAAN: "Kerahasiaan pasien",
  DOKUMENTASI: "Dokumentasi",
  LAINNYA: "Lainnya",
} as const;
export type KategoriPelanggaran = keyof typeof KATEGORI_PELANGGARAN;

type Jenis = {
  label: string;
  jalur: JalurDisiplin;
  /** Tidak ada di jalur profesi; pada `LAIN` diisi pengguna. */
  tingkat?: TingkatDisiplin;
  /** Pada `LAIN` diisi pengguna. */
  masa?: MasaTindakan;
  /** Hanya ada untuk PNS (PP 94/2021). */
  pns?: true;
  /** Lamanya menurut aturan, dalam bulan. */
  bulan?: readonly number[];
  /** Penetap yang lazim bila berbeda dari penetap jalurnya. */
  penetap?: string;
  /** Selama berlaku, SIP orangnya dihitung tidak berlaku (PRD Laporan §7.5 butir 5). */
  henti?: "STR" | "SIP";
};

export const JENIS_TINDAKAN = {
  TEGURAN_LISAN: { label: "Teguran lisan", jalur: "KEPEGAWAIAN", tingkat: "RINGAN", masa: "SEKALI" },
  TEGURAN_TERTULIS: { label: "Teguran tertulis", jalur: "KEPEGAWAIAN", tingkat: "RINGAN", masa: "SEKALI" },
  TIDAK_PUAS: { label: "Pernyataan tidak puas secara tertulis", jalur: "KEPEGAWAIAN", tingkat: "RINGAN", masa: "SEKALI" },
  POTONG_TUKIN: { label: "Pemotongan tunjangan kinerja 25%", jalur: "KEPEGAWAIAN", tingkat: "SEDANG", masa: "BERJANGKA", pns: true, bulan: [6, 9, 12] },
  TURUN_JABATAN: { label: "Penurunan jabatan setingkat lebih rendah", jalur: "KEPEGAWAIAN", tingkat: "BERAT", masa: "BERJANGKA", pns: true, bulan: [12] },
  BEBAS_JABATAN: { label: "Pembebasan dari jabatan menjadi pelaksana", jalur: "KEPEGAWAIAN", tingkat: "BERAT", masa: "BERJANGKA", pns: true, bulan: [12] },
  BERHENTI: { label: "Pemberhentian dengan hormat tidak atas permintaan sendiri", jalur: "KEPEGAWAIAN", tingkat: "BERAT", masa: "MENETAP", pns: true },
  LAIN: { label: "Lainnya, sesuai surat keputusan", jalur: "KEPEGAWAIAN" },
  RS_PERINGATAN: { label: "Peringatan tertulis", jalur: "RS", masa: "SEKALI" },
  RS_BATAS: { label: "Pembatasan kewenangan klinis", jalur: "RS", masa: "BERJANGKA" },
  RS_SUPERVISI: { label: "Bekerja di bawah supervisi", jalur: "RS", masa: "BERJANGKA" },
  RS_CABUT_SEMENTARA: { label: "Pencabutan kewenangan klinis sementara", jalur: "RS", masa: "BERJANGKA" },
  RS_CABUT_TETAP: { label: "Pencabutan kewenangan klinis tetap", jalur: "RS", masa: "MENETAP" },
  MDP_PERINGATAN: { label: "Peringatan tertulis", jalur: "MDP", masa: "SEKALI" },
  MDP_REKOMENDASI: { label: "Rekomendasi pencabutan SIP", jalur: "MDP", masa: "SEKALI" },
  MDP_PELATIHAN: { label: "Wajib pendidikan atau pelatihan", jalur: "MDP", masa: "BERJANGKA" },
  MDP_STR: { label: "Penonaktifan STR sementara", jalur: "MDP", masa: "BERJANGKA", henti: "STR" },
  SIP_DICABUT: { label: "SIP dicabut", jalur: "MDP", masa: "MENETAP", penetap: "DPMPTSP", henti: "SIP" },
} as const satisfies Record<string, Jenis>;
export type JenisTindakan = keyof typeof JENIS_TINDAKAN;

/** Bentuk longgar `JENIS_TINDAKAN`, untuk membaca sifat yang hanya dimiliki sebagian jenis. */
export const sifatJenis = (jenis: string): Jenis | undefined =>
  Object.hasOwn(JENIS_TINDAKAN, jenis) ? JENIS_TINDAKAN[jenis as JenisTindakan] : undefined;

export const DAFTAR_JENIS_TINDAKAN = Object.keys(JENIS_TINDAKAN) as JenisTindakan[];
/** Jenis yang membuat SIP dihitung tidak berlaku. */
export const JENIS_HENTI = DAFTAR_JENIS_TINDAKAN.filter((j) => sifatJenis(j)?.henti);

/** Penetap yang lazim di tiap jalur; "" = beragam. */
export const PENETAP_LAZIM: Record<JalurDisiplin, string> = {
  KEPEGAWAIAN: "",
  RS: "Direktur",
  MDP: "Majelis Disiplin Profesi",
};

/** Keadaan satu tindakan — dihitung (komkep.disiplin.aturan.ts), tidak pernah disimpan. */
export const KEADAAN_TINDAKAN = {
  DICABUT: "Dicabut",
  BELUM: "Belum berlaku",
  BERLAKU: "Sedang berlaku",
  SELESAI: "Selesai",
} as const;
export type KeadaanTindakan = keyof typeof KEADAAN_TINDAKAN;

/** Panjang kolom di DB. Server memotong diam-diam (sql_mode tidak strict) → dicek sebelum menulis. */
export const BATAS_DISIPLIN = { jenisTeks: 200, uraian: 500, nomorSk: 100, penetap: 150 } as const;
