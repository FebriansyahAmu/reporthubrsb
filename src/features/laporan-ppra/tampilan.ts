import { labelLayanan } from "@/server/modules/ppra/ppra.dokumen";
import type { BarisPpra } from "@/server/modules/ppra/ppra.types";
import { MONTHS_ID } from "@/server/modules/rl41/rl41.constants";

/** Teks tabel laporan PPRA. Waktunya jam dinding RS ("YYYY-MM-DD HH:mm"), tanpa pergeseran zona waktu. */

const hari = (w: string) => String(Number(w.slice(8, 10)));
const bulan = (w: string) => MONTHS_ID[Number(w.slice(5, 7)) - 1].slice(0, 3);
const tahun = (w: string) => w.slice(0, 4);

/** "3 Nov 2026" */
export const tgl = (w: string) => `${hari(w)} ${bulan(w)} ${tahun(w)}`;
/** "09.15" */
export const jam = (w: string) => w.slice(11, 16).replace(":", ".");

/** "1 – 8 Nov 2026", "28 Okt – 3 Nov 2026", "30 Des 2025 – 2 Jan 2026", atau satu tanggal saja. */
export function rentangTgl(a: string, b: string): string {
  if (a.slice(0, 10) === b.slice(0, 10)) return tgl(b);
  if (a.slice(0, 7) === b.slice(0, 7)) return `${hari(a)} – ${tgl(b)}`;
  if (tahun(a) === tahun(b)) return `${hari(a)} ${bulan(a)} – ${tgl(b)}`;
  return `${tgl(a)} – ${tgl(b)}`;
}

/** Layanan dan ruang tempat resep ditulis; layanannya tidak diulang bila sudah tersebut di nama ruangnya. */
export function asalResep({ layanan, ruangan }: Pick<BarisPpra, "layanan" | "ruangan">): string {
  const label = labelLayanan(layanan);
  if (!ruangan) return label;
  return ruangan.toLowerCase().includes(label.toLowerCase()) ? ruangan : `${label}, ${ruangan}`;
}
