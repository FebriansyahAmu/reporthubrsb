/**
 * Surat Peringatan 2 (SP-2) dari komite (PRD Laporan §7.6): pengenalan tindakannya, isian suratnya,
 * dan nomornya. Fungsi murni, dipakai layar dan server. Bunyi suratnya ada di komkep.sp2.pdf.ts.
 */
import { ISIAN_SP2_KOSONG, TINDAKAN_SP, type IsianSp2 } from "./komkep.disiplin.constants";
import { keTeksTanggal } from "./komkep.isian";
import { teksJam } from "./komkep.rapat.aturan";

type TingkatSp = keyof typeof TINDAKAN_SP;

/** Harus di depan: "Pencabutan SP 2" dan "Usulan SP 2" bukan penerbitan SP-2, begitu juga "SP 2 dibatalkan". */
const SP =
  /^\s*(?:(?:pemberian|penerbitan|penetapan)\s+)?(?:surat\s+peringatan(?:[\s.(-]*sp)?|sp)[\s.(-]*(?:ke[\s-]*)?(?:(1|i|satu|pertama)|2|ii|dua)(?![\p{L}\p{N}])(?![\s(-]*(?:di)?(?:batal|cabut))/iu;

/** "SP 2", "Surat Peringatan II", "surat peringatan kedua" → 2. null = bukan penerbitan SP-1 atau SP-2. */
export function tingkatSp(tindakan: string): TingkatSp | null {
  const m = SP.exec(tindakan);
  return m && (m[1] ? 1 : 2);
}

/** Isian yang hanya berisi sebutan SP → ejaan bakunya; yang memuat hal lain dibiarkan (null). */
export function bakukanSp(tindakan: string): string | null {
  const tingkat = tingkatSp(tindakan);
  if (!tingkat) return null;
  // Setelah "Surat Peringatan 2" boleh ada "(SP-2)", selama tingkatnya sama.
  const sisa = tindakan.replace(SP, "").replace(/[\s().-]/g, "").toLowerCase();
  return ["", `sp${tingkat}`, `sp${"i".repeat(tingkat)}`].includes(sisa) ? TINDAKAN_SP[tingkat] : null;
}

/** Nomor surat di dalam teks bebas: sedikitnya tiga garis miring, jadi tanggal tidak terbaca sebagai nomor. */
const nomorDalam = (teks: string): string => /[\w.-]+(?:\/[\w.-]+){3,}/.exec(teks)?.[0].replace(/^no(?:mor)?\.?(?=\d)|[.-]+$/gi, "") ?? "";

/** Nomor SP-1 dari catatan orangnya (terbaru dulu) sampai tanggal SP-2-nya; "" bila SP-1-nya atau nomornya belum dicatat. */
export const nomorSp1Dari = (tindakan: readonly { tindakan: string; keterangan: string; tanggal: string }[], sampai: string): string =>
  tindakan.filter((t) => t.tanggal <= sampai && tingkatSp(t.tindakan) === 1).map((t) => nomorDalam(t.keterangan)).find(Boolean) ?? "";

const ROMAWI = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
export const duaAngka = (n: number): string => String(n).padStart(2, "0");

/** Bulan dan tahunnya mengikuti tanggal surat: (3, "2027-01-02") → "800/RSUD.01/SP/KOMITE-KK/03/I/2027". */
export const nomorSp2 = (urut: number, tanggal: string): string =>
  `800/RSUD.01/SP/KOMITE-KK/${duaAngka(urut)}/${ROMAWI[Number(tanggal.slice(5, 7)) - 1]}/${tanggal.slice(0, 4)}`;

/** Isi satu surat yang sudah diperiksa. */
export type NilaiSp2 = {
  /** Nomor urut dalam tahunnya. */
  urut: number;
  pelanggaran: string;
  nomorSp1: string;
  hadapTanggal: string;
  /** "09:00" (WITA) */
  hadapJam: string;
  hadapTempat: string;
};

/** Nilai kolom → teks isian; null = tanpa surat. */
export const isianSp2 = (s: NilaiSp2 | null): IsianSp2 =>
  s
    ? {
        buatSurat: "ya",
        urut: duaAngka(s.urut),
        pelanggaran: s.pelanggaran,
        nomorSp1: s.nomorSp1,
        hadapTanggal: keTeksTanggal(s.hadapTanggal),
        hadapJam: teksJam(s.hadapJam),
        hadapTempat: s.hadapTempat,
      }
    : ISIAN_SP2_KOSONG;
