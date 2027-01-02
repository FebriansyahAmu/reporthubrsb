/** Isian penandatangan laporan tahunan dan surat SP-2. Bebas `server-only` (dipakai layar juga). */

export const KOLOM_PENANDATANGAN = {
  ketuaNama: "Nama ketua komite",
  ketuaNip: "NIP ketua komite",
  etikNama: "Nama ketua sub komite etika",
  etikNip: "NIP ketua sub komite etika",
  direkturNama: "Nama direktur",
  direkturNip: "NIP direktur",
} as const;
export type IsianPenandatangan = Record<keyof typeof KOLOM_PENANDATANGAN, string>;
export const PENANDATANGAN_KOSONG: IsianPenandatangan = { ketuaNama: "", ketuaNip: "", etikNama: "", etikNip: "", direkturNama: "", direkturNip: "" };
export const BATAS_PENANDATANGAN = { nama: 150, nip: 30 } as const;
