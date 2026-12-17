/**
 * Pilihan periode RL 3.11 (murni, tanpa React). Juknis: dilaporkan TAHUNAN;
 * pilihan bulan untuk memantau sepanjang tahun.
 */
import { batasBulan, bulanDari, geserBulan, TAHUN_AWAL, type Rentang } from "@/features/laporan-rl32/periode";
import { rentangBulan } from "@/server/modules/rl32/rl32.periode";

export type ModeRl311 = "tahun" | "bulan";
export type PilihanRl311 = { mode: ModeRl311; tahun: number; bulan: number };

export { TAHUN_AWAL };

/** Bawaan: tahun lalu (laporan tahunan dikirim setelah tahunnya berakhir). */
export function pilihanAwalRl311(hariIni: string): PilihanRl311 {
  const kini = bulanDari(hariIni);
  const lalu = geserBulan(kini, -1);
  return { mode: "tahun", tahun: Math.max(TAHUN_AWAL, kini.tahun - 1), bulan: lalu.bulan };
}

export const rentangRl311 = (p: PilihanRl311): Rentang =>
  p.mode === "tahun" ? { from: `${p.tahun}-01-01`, to: `${p.tahun}-12-31` } : rentangBulan(p.tahun, p.bulan);

/** Jaga pilihan di antara Januari TAHUN_AWAL dan bulan/tahun berjalan. */
export function batasRl311(p: PilihanRl311, hariIni: string): PilihanRl311 {
  const kini = bulanDari(hariIni);
  if (p.mode === "tahun") return { ...p, tahun: Math.min(Math.max(p.tahun, TAHUN_AWAL), kini.tahun) };
  // Bulan dan tahun dibatasi bersama: membatasi tahunnya dulu membuat Januari tahun depan jadi Januari tahun ini.
  const b = batasBulan({ tahun: p.tahun, bulan: p.bulan }, kini);
  return { ...p, tahun: b.tahun, bulan: b.bulan };
}

/** Maju/mundur satu tahun atau satu bulan. */
export const geserRl311 = (p: PilihanRl311, n: number, hariIni: string): PilihanRl311 =>
  batasRl311(p.mode === "tahun" ? { ...p, tahun: p.tahun + n } : { ...p, ...geserBulan({ tahun: p.tahun, bulan: p.bulan }, n) }, hariIni);

export function bisaGeser(p: PilihanRl311, n: number, hariIni: string): boolean {
  const g = geserRl311(p, n, hariIni);
  return g.tahun !== p.tahun || g.bulan !== p.bulan;
}

/** Ganti mode: tahunnya dipertahankan; bulan ikut dibatasi bila tahunnya tahun berjalan. */
export const gantiModeRl311 = (p: PilihanRl311, mode: ModeRl311, hariIni: string): PilihanRl311 => batasRl311({ ...p, mode }, hariIni);
