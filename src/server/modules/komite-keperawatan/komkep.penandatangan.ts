/** Isian penandatangan laporan tahunan. Bebas `server-only` (dipakai layar juga). */

export const KOLOM_PENANDATANGAN = {
  ketuaNama: "Nama ketua komite",
  ketuaNip: "NIP ketua komite",
  direkturNama: "Nama direktur",
  direkturNip: "NIP direktur",
} as const;
export type IsianPenandatangan = Record<keyof typeof KOLOM_PENANDATANGAN, string>;
export const PENANDATANGAN_KOSONG: IsianPenandatangan = { ketuaNama: "", ketuaNip: "", direkturNama: "", direkturNip: "" };
export const BATAS_PENANDATANGAN = { nama: 150, nip: 30 } as const;
