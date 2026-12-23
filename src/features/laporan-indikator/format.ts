import { MONTHS_ID } from "@/server/modules/rl41/rl41.constants";

const desimal = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const satuDesimal = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });

/** Nilai indikator dua desimal; null = tidak bisa dihitung. */
export const nilai2 = (n: number | null) => (n == null ? "–" : desimal.format(n));
/** Bilangan dasar; rata-rata tempat tidur bisa berdesimal satu. */
export const angka1 = (n: number) => satuDesimal.format(n);

/** "2026" atau "September 2026". */
export const labelKunci = (k: string) => (k.length === 4 ? k : `${MONTHS_ID[Number(k.slice(5, 7)) - 1]} ${k.slice(0, 4)}`);
export const bulanPendek = (k: string) => MONTHS_ID[Number(k.slice(5, 7)) - 1].slice(0, 3);
