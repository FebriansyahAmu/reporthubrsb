/** Cara menulis angka dan tanggal, sama di layar, Excel, dan PDF. Fungsi murni; tanggal berupa "YYYY-MM-DD". */

const persenFmt = new Intl.NumberFormat("id-ID", { style: "percent", maximumFractionDigits: 1 });

/** 108 dari 121 → "89,3%"; tanpa pembagi → "–". */
export const persen = (bagian: number, seluruh: number): string => (seluruh > 0 ? persenFmt.format(bagian / seluruh) : "–");

const tanggalFmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** "2026-12-17" → "17 Desember 2026" (tanggal kalender, tidak bergeser zona waktu). */
export const tanggalPanjang = (iso: string): string => tanggalFmt.format(new Date(`${iso}T00:00:00Z`));

const tanggalBerhariFmt = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** "2026-09-28" → "Senin, 28 September 2026". */
export const tanggalBerhari = (iso: string): string => tanggalBerhariFmt.format(new Date(`${iso}T00:00:00Z`));

const tanggalPendekFmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** "2026-12-17" → "17 Des 2026". */
export const tanggalPendek = (iso: string): string => tanggalPendekFmt.format(new Date(`${iso}T00:00:00Z`));
