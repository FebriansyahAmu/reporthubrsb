/**
 * Perhitungan murni tab "Analisis per DPJP" (tanpa akses DB / server-only agar
 * dapat diuji unit). Dipakai `pengunjung.service.ts`.
 */
import type { DpjpStatRow } from "./pengunjung.dal";
import type { DpjpItem } from "./pengunjung.types";

export const num = (v: number | bigint | null | undefined): number => (v == null ? 0 : Number(v));

/** Pembagian aman dibulatkan ke `dp` desimal (0 bila penyebut ≤ 0). */
export const bagi = (a: number, b: number, dp = 2): number =>
  b > 0 ? Math.round((a / b) * 10 ** dp) / 10 ** dp : 0;

/** Baris statistik DPJP (mentah) → item siap tampil (rata-rata & persentase). */
export function mapDpjp(r: DpjpStatRow, totalKunjungan: number): DpjpItem {
  const kunjungan = num(r.kunjungan);
  const pasien = num(r.pasien);
  const hariPraktik = num(r.hari);
  const nama = r.dokter?.trim();
  return {
    nip: r.nip ?? null,
    dokter: nama || "Tanpa DPJP",
    kunjungan,
    pasien,
    baru: num(r.baru),
    hariPraktik,
    perPasien: bagi(kunjungan, pasien),
    perHari: bagi(kunjungan, hariPraktik),
    pctKunjungan: bagi(kunjungan * 100, totalKunjungan, 1),
  };
}
