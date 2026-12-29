/**
 * Isian tindakan disiplin (PRD Laporan §7). Bebas `server-only` (dipakai layar juga). Tindakannya
 * disimpan sebagai teks yang dibaca orang, bukan kode: boleh dipilih dari saran, boleh diketik.
 */

/** Tindakan yang lazim; ditawarkan saat mengisi. */
export const SARAN_TINDAKAN = [
  "Teguran lisan",
  "Teguran tertulis",
  "Pernyataan tidak puas secara tertulis",
  "Pemotongan tunjangan kinerja",
  "Penurunan jabatan",
  "Pembebasan dari jabatan",
  "Bekerja di bawah supervisi",
  "Wajib mengikuti pelatihan",
  "Pembatasan kewenangan klinis",
  "Pencabutan kewenangan klinis",
  "STR dinonaktifkan",
  "SIP dicabut",
  "Pemberhentian",
] as const;

export const KOLOM_DISIPLIN = { tindakan: "Tindakan", keterangan: "Keterangan" } as const;
export type IsianDisiplin = Record<keyof typeof KOLOM_DISIPLIN, string>;
export const ISIAN_DISIPLIN_KOSONG: IsianDisiplin = { tindakan: "", keterangan: "" };

/** Panjang kolom di DB. Server memotong diam-diam (sql_mode tidak strict) → dicek sebelum menulis. */
export const BATAS_DISIPLIN = { tindakan: 200, keterangan: 500 } as const;
