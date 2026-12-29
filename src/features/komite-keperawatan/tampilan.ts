import { Ban, CalendarClock, CircleCheck, CircleSlash, CircleX, FileQuestion, Hourglass, type LucideIcon } from "lucide-react";
import { selisihHari, tambahBulan } from "@/server/modules/komite-keperawatan/komkep.aturan";
import { DAFTAR_STATUS, type StatusKredensial } from "@/server/modules/komite-keperawatan/komkep.constants";

/** Ikon & warna tiap status kredensialing. Warna selalu ditemani ikon dan teks. */
export const TAMPILAN_STATUS: Record<
  StatusKredensial,
  { ikon: LucideIcon; teks: string; isi: string; lencana: "success" | "warning" | "info" | "danger" | "outline" }
> = {
  AKTIF: { ikon: CircleCheck, teks: "text-success", isi: "bg-success", lencana: "success" },
  SEGERA: { ikon: CalendarClock, teks: "text-warning", isi: "bg-warning", lencana: "warning" },
  PENGURUSAN: { ikon: Hourglass, teks: "text-brand", isi: "bg-brand", lencana: "info" },
  KEDALUWARSA: { ikon: CircleX, teks: "text-danger", isi: "bg-danger", lencana: "danger" },
  BELUM_ADA: { ikon: FileQuestion, teks: "text-foreground", isi: "bg-foreground", lencana: "danger" },
  TIDAK_BERLAKU: { ikon: Ban, teks: "text-danger", isi: "bg-danger", lencana: "danger" },
  TIDAK_BERTUGAS: { ikon: CircleSlash, teks: "text-muted-foreground", isi: "bg-border-strong", lencana: "outline" },
};

/** Status yang ditampilkan di rekap. "SIP tidak berlaku" jarang terjadi: baru muncul bila ada orangnya. */
export const statusTampil = (jumlah: Record<StatusKredensial, number>, terpilih?: string): StatusKredensial[] =>
  DAFTAR_STATUS.filter((s) => s !== "TIDAK_BERLAKU" || jumlah[s] > 0 || s === terpilih);

const persenFmt = new Intl.NumberFormat("id-ID", { style: "percent", maximumFractionDigits: 1 });

/** 108 dari 121 → "89,3%"; tanpa pembagi → "–". */
export const persen = (bagian: number, seluruh: number): string => (seluruh > 0 ? persenFmt.format(bagian / seluruh) : "–");

const tanggalFmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** "2026-12-17" → "17 Desember 2026" (tanggal kalender, tidak bergeser zona waktu). */
export const tanggalPanjang = (iso: string): string => tanggalFmt.format(new Date(`${iso}T00:00:00Z`));

const tanggalPendekFmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** "2026-12-17" → "17 Des 2026". */
export const tanggalPendek = (iso: string): string => tanggalPendekFmt.format(new Date(`${iso}T00:00:00Z`));

const waktuFmt = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Makassar",
});

/** Instan ISO → "17 Desember 2026 pukul 11.46" menurut WITA. */
export const waktuWita = (iso: string): string => waktuFmt.format(new Date(iso));

/** Jumlah bulan kalender penuh dari `a` ke `b` (a ≤ b). */
export function bulanPenuh(a: string, b: string): number {
  const [t1, b1] = a.split("-").map(Number);
  const [t2, b2] = b.split("-").map(Number);
  const n = (t2 - t1) * 12 + b2 - b1;
  return tambahBulan(a, n) > b ? n - 1 : n;
}

/** Lama dalam satuan yang enak dibaca: "16 hari", "5 bulan", "3 tahun 2 bulan". */
export function lama(a: string, b: string): string {
  const hari = selisihHari(a, b);
  // Di bawah dua bulan, jumlah hari lebih berguna daripada "1 bulan".
  if (hari < 60) return `${hari} hari`;
  const n = bulanPenuh(a, b);
  const tahun = Math.floor(n / 12);
  const bulan = n % 12;
  return [tahun && `${tahun} tahun`, bulan && `${bulan} bulan`].filter(Boolean).join(" ");
}

/** Bagian masa berlaku yang sudah terpakai, 0–1. Tanpa tanggal terbit → null. */
export function masaTerpakai(terbit: string | null, sampai: string, hariIni: string): number | null {
  const masa = terbit ? selisihHari(terbit, sampai) : 0;
  return terbit && masa > 0 ? Math.min(1, Math.max(0, selisihHari(terbit, hariIni) / masa)) : null;
}

const GELAR_DEPAN = /^(ns|hj?|dra?|drg|ir|prof)\.?$/i;

/** "Ns. Rina Contoh, S.Kep" → "RC". */
export const inisial = (nama: string): string =>
  nama
    .split(",")[0]
    .trim()
    .split(/\s+/)
    .filter((k) => !GELAR_DEPAN.test(k))
    .slice(0, 2)
    .map((k) => k.charAt(0).toUpperCase())
    .join("");

/** Jarak hari ini ke tanggal berakhir: "16 hari lagi", "Hari terakhir", "Lewat 62 hari". */
export function sisaWaktu(hariIni: string, sampai: string): string {
  if (sampai === hariIni) return "Hari terakhir";
  return sampai > hariIni ? `${lama(hariIni, sampai)} lagi` : `Lewat ${lama(sampai, hariIni)}`;
}
