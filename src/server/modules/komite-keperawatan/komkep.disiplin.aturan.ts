/**
 * Aturan tindakan disiplin (PRD Laporan §7.4) — SATU-SATUNYA tempat keadaannya dihitung. Fungsi
 * murni; tanggal berupa "YYYY-MM-DD" dan "hari ini" (WITA) selalu diberikan pemanggil. Pengaruhnya
 * pada SIP dihitung di komkep.aturan.ts, bersama status kredensialing lainnya.
 */
import { tambahBulan, tambahHari } from "./komkep.aturan";
import type { JenisTindakan, KeadaanTindakan, MasaTindakan } from "./komkep.disiplin.constants";

export type WaktuTindakan = { masa: MasaTindakan; mulai: string; sampai: string | null; dicabut: boolean };

/** Aturan pertama yang cocok menang. Pada hari tanggal akhirnya, tindakannya masih berlaku. */
export function keadaanTindakan(t: WaktuTindakan, hariIni: string): KeadaanTindakan {
  if (t.dicabut) return "DICABUT";
  if (t.mulai > hariIni) return "BELUM";
  if (t.masa === "MENETAP" || (t.masa === "BERJANGKA" && t.sampai !== null && t.sampai >= hariIni)) return "BERLAKU";
  return "SELESAI";
}

/** Hari terakhir tindakan yang lamanya sekian bulan: mulai 1 Januari selama 12 bulan = 31 Desember. */
export function akhirTindakan(mulai: string, bulan: number): string {
  const akhir = tambahBulan(mulai, bulan);
  // Bulan tujuannya lebih pendek (31 Agustus + 6 bulan): sudah hari terakhir bulan itu.
  return akhir.slice(8) < mulai.slice(8) ? akhir : tambahHari(akhir, -1);
}

/** Bunyi keputusan yang mengakhiri hubungan kerja, bukan hanya jabatan atau tunjangannya. */
const BUNYI_BERHENTI = /\b(berhenti|diberhentikan|pemberhentian|pemutusan|diputus|phk)\b/i;
const BUKAN_ORANGNYA = /\b(jabatan|tunjangan|jasa|insentif)\b/i;

/** Orangnya diberhentikan: status kerjanya perlu disesuaikan. Jenis di luar daftar dibaca dari bunyinya. */
export const memberhentikan = (t: { jenis: JenisTindakan; jenisTeks: string; masa: MasaTindakan }): boolean =>
  t.jenis === "BERHENTI" ||
  (t.jenis === "LAIN" && t.masa === "MENETAP" && BUNYI_BERHENTI.test(t.jenisTeks) && !BUKAN_ORANGNYA.test(t.jenisTeks));

/** Isi kolom Disiplin di daftar tenaga. Jenis tindakannya sengaja tidak ada: hanya di halaman orangnya. */
export type RingkasDisiplin = {
  keadaan: "BERLAKU" | "BELUM" | "PERNAH";
  /** BERLAKU: hari terakhirnya (null = menetap). BELUM: hari mulainya. PERNAH: null. */
  tanggal: string | null;
  /** Tahun keputusannya, terbaru dulu. */
  tahun: number[];
};

/** Tindakan yang dicabut tidak dihitung. null = belum pernah. */
export function ringkasDisiplin(daftar: readonly (WaktuTindakan & { tanggalSk: string })[], hariIni: string): RingkasDisiplin | null {
  const sah = daftar.filter((t) => !t.dicabut);
  if (sah.length === 0) return null;
  const tahun = [...new Set(sah.map((t) => Number(t.tanggalSk.slice(0, 4))))].sort((a, b) => b - a);
  const dalam = (k: KeadaanTindakan) => sah.filter((t) => keadaanTindakan(t, hariIni) === k);
  const berlaku = dalam("BERLAKU");
  if (berlaku.length > 0) {
    const menetap = berlaku.some((t) => t.masa === "MENETAP");
    return { keadaan: "BERLAKU", tanggal: menetap ? null : berlaku.map((t) => t.sampai!).sort().at(-1)!, tahun };
  }
  const belum = dalam("BELUM");
  if (belum.length > 0) return { keadaan: "BELUM", tanggal: belum.map((t) => t.mulai).sort()[0], tahun };
  return { keadaan: "PERNAH", tanggal: null, tahun };
}
