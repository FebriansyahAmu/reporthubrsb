/**
 * Aturan tindakan disiplin (PRD Laporan §7.4) — fungsi murni. Tindakannya teks bebas, jadi akibatnya
 * pada SIP dan status kerja dikenali dari bunyinya. Formulir memperlihatkannya sebelum disimpan.
 */
import type { HentiSip } from "./komkep.aturan";
import { SARAN_TINDAKAN } from "./komkep.disiplin.constants";
import { bakukanSp } from "./komkep.sp2";

const kecil = (s: string) => s.toLocaleLowerCase("id");

/** Ejaan baku bila sama dengan salah satu saran ("sip dicabut" → "SIP dicabut", "SP 2" → "Surat Peringatan 2 (SP-2)"); selain itu apa adanya. */
export const bakukanTindakan = (teks: string): string => SARAN_TINDAKAN.find((s) => kecil(s) === kecil(teks)) ?? bakukanSp(teks) ?? teks;

/** Baru peringatan atau usulan: izin atau pekerjaannya sendiri belum tersentuh. */
const BELUM_DIPUTUS = /\b(teguran|peringatan|ancaman|rekomendasi|usul|usulan|rencana)\b/i;
/** Satu surat bisa memuat beberapa tindakan ("Teguran tertulis dan SIP dicabut"): dibaca satu per satu. */
const yangDiputus = (tindakan: string) => tindakan.split(/[,;+]|\b(?:dan|serta)\b/i).filter((t) => !BELUM_DIPUTUS.test(t));

const DIHENTIKAN = /cabut|non-?\s?aktif|beku/i;
const SIP = /\bsip\b|\bsurat izin praktik\b/i;
const STR = /\bstr\b|\bsurat tanda registrasi\b/i;

/** Izin yang dihentikan tindakan ini; selama itu SIP orangnya dihitung tidak berlaku. "" = tidak ada. */
export function hentiDari(tindakan: string): HentiSip["sebab"] | "" {
  // Digabung lagi: "STR dan SIP dicabut" berbagi satu kata kerja.
  const diputus = yangDiputus(tindakan).join(" dan ");
  if (!DIHENTIKAN.test(diputus)) return "";
  // STR dulu: tanpa STR, SIP mana pun tidak berlaku.
  return STR.test(diputus) ? "STR" : SIP.test(diputus) ? "SIP" : "";
}

const BERHENTI = /\b(berhenti|diberhentikan|pemberhentian|pemutusan|diputus|phk)\b/i;
/** Yang berhenti jabatan atau tunjangannya, atau hanya sementara: orangnya tetap bekerja. */
const TETAP_BEKERJA = /\b(jabatan|tunjangan|jasa|insentif|sementara)\b/i;

/** Orangnya diberhentikan: status kerjanya perlu disesuaikan. */
export const memberhentikan = (tindakan: string): boolean => yangDiputus(tindakan).some((t) => BERHENTI.test(t) && !TETAP_BEKERJA.test(t));

/** Isi kolom Disiplin di daftar tenaga. Tindakannya sendiri sengaja tidak ada: hanya di halaman orangnya. */
export type RingkasDisiplin = {
  /** Tanggal tindakan terbaru yang belum ditandai selesai; null = semuanya sudah selesai. */
  berjalan: string | null;
  /** Tahun pencatatannya, terbaru dulu. */
  tahun: number[];
};

/** null = belum pernah mendapat tindakan. */
export function ringkasDisiplin(daftar: readonly { tanggal: string; selesai: boolean }[]): RingkasDisiplin | null {
  if (daftar.length === 0) return null;
  const berjalan = daftar.flatMap((t) => (t.selesai ? [] : [t.tanggal])).sort().at(-1) ?? null;
  return { berjalan, tahun: [...new Set(daftar.map((t) => Number(t.tanggal.slice(0, 4))))].sort((a, b) => b - a) };
}
