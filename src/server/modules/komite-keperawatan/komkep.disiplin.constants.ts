/**
 * Isian tindakan disiplin (PRD Laporan §7). Bebas `server-only` (dipakai layar juga). Tindakannya
 * disimpan sebagai teks yang dibaca orang, bukan kode: boleh dipilih dari saran, boleh diketik.
 */

/** Surat Peringatan dalam ejaan bakunya. Untuk SP-2, suratnya disusun aplikasi (komkep.sp2.ts). */
export const TINDAKAN_SP = { 1: "Surat Peringatan 1 (SP-1)", 2: "Surat Peringatan 2 (SP-2)" } as const;

/** Tindakan yang lazim; ditawarkan saat mengisi. */
export const SARAN_TINDAKAN = [
  TINDAKAN_SP[1],
  TINDAKAN_SP[2],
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
/** Isian surat SP-2; hanya dipakai bila tindakannya SP-2 dan `buatSurat` "ya". */
export const KOLOM_SP2 = {
  buatSurat: "Surat SP-2",
  urut: "Nomor urut surat",
  pelanggaran: "Pelanggaran",
  nomorSp1: "Nomor SP-1",
  hadapTanggal: "Menghadap pada",
  hadapJam: "Jam",
  hadapTempat: "Tempat",
} as const;
export type IsianSp2 = Record<keyof typeof KOLOM_SP2, string>;
export type IsianDisiplin = Record<keyof typeof KOLOM_DISIPLIN, string> & IsianSp2;
export const ISIAN_SP2_KOSONG: IsianSp2 = { buatSurat: "", urut: "", pelanggaran: "", nomorSp1: "", hadapTanggal: "", hadapJam: "", hadapTempat: "" };
export const ISIAN_DISIPLIN_KOSONG: IsianDisiplin = { tindakan: "", keterangan: "", ...ISIAN_SP2_KOSONG };

/** Panjang kolom di DB. Server memotong diam-diam (sql_mode tidak strict) → dicek sebelum menulis. */
export const BATAS_DISIPLIN = { tindakan: 200, keterangan: 500 } as const;
/** Supaya suratnya tetap rapi di satu lembar; kolomnya di DB lebih panjang. */
export const BATAS_SP2 = { pelanggaran: 60, nomorSp1: 60, hadapTempat: 60 } as const;
