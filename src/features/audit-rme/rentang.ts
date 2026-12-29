import { selisihHari, tambahHari } from "@/server/modules/rl32/rl32.periode";

/**
 * Aturan pemilih rentang hari dinas (tanggal "YYYY-MM-DD", inklusif). Bebas
 * React agar bisa diuji.
 */

export type Rentang = { from: string; to: string };

/** Rentang `hari` hari yang berakhir hari ini. */
export const rentangTerakhir = (hari: number, hariIni: string): Rentang => ({ from: tambahHari(hariIni, 1 - hari), to: hariIni });

/** Pintasan yang persis sama dengan rentang ini. */
export const pintasanAktif = (r: Rentang, pintasan: readonly number[], hariIni: string) =>
  r.to === hariIni ? pintasan.find((h) => selisihHari(r.from, r.to) === h - 1) : undefined;

/** Dua tanggal yang diklik, urutan bebas → rentang. */
export const susunRentang = (a: string, b: string): Rentang => (a <= b ? { from: a, to: b } : { from: b, to: a });

/**
 * Tanggal yang masih boleh diklik. Setelah tanggal pertama dipilih, hanya yang
 * menghasilkan rentang ≤ `maksHari` — supaya server tidak pernah menolaknya.
 */
export function batasKlik(pertama: string | null, awal: string, hariIni: string, maksHari: number): { min: string; maks: string } {
  if (!pertama) return { min: awal, maks: hariIni };
  const min = tambahHari(pertama, 1 - maksHari);
  const maks = tambahHari(pertama, maksHari - 1);
  return { min: min < awal ? awal : min, maks: maks > hariIni ? hariIni : maks };
}
