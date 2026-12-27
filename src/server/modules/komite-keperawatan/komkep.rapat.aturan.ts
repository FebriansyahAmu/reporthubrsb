/**
 * Aturan rapat (PRD Rapat §8) — SATU-SATUNYA tempat keadaan rapat, tindak lanjut, kuorum,
 * dan kelengkapan notula dihitung. Fungsi murni; tanggal berupa "YYYY-MM-DD", jam "HH:MM",
 * dan "sekarang" (WITA) selalu diberikan pemanggil.
 */
import { selisihHari, tambahBulan } from "./komkep.aturan";
import { NAMA_BULAN } from "./komkep.proker.aturan";
import { BATAS_RAPAT, type KeadaanRapat, type KeadaanTindak } from "./komkep.rapat.constants";

/** Sekarang menurut WITA. */
export type Kini = { tanggal: string; jam: string };

const kiniFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Makassar",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
export function kiniWita(saat: Date = new Date()): Kini {
  const b = Object.fromEntries(kiniFmt.formatToParts(saat).map((p) => [p.type, p.value]));
  return { tanggal: `${b.year}-${b.month}-${b.day}`, jam: `${b.hour}:${b.minute}` };
}

export type WaktuRapat = { tanggal: string; jamMulai: string; jamSelesai: string };

/** Sudah berakhir; tanpa jam selesai, dihitung dari jam mulainya. */
export const sudahLewat = (r: WaktuRapat, kini: Kini): boolean =>
  `${r.tanggal} ${r.jamSelesai || r.jamMulai}` < `${kini.tanggal} ${kini.jam}`;

/** Aturan pertama yang cocok menang (PRD §8.3). */
export function keadaanRapat(r: WaktuRapat & { ditetapkan: boolean; dibatalkan: boolean }, kini: Kini): KeadaanRapat {
  if (r.dibatalkan) return "DIBATALKAN";
  if (r.ditetapkan) return "SELESAI";
  return sudahLewat(r, kini) ? "PERLU_HASIL" : "TERJADWAL";
}

export function keadaanTindak(t: { target: string; selesaiTanggal: string | null }, hariIni: string): KeadaanTindak {
  if (t.selesaiTanggal) return "SELESAI";
  return t.target < hariIni ? "TERLAMBAT" : "BERJALAN";
}

/** Yang belum selesai dan paling dekat targetnya dulu; yang selesai di belakang, terbaru dulu. */
export function urutTindak<T extends { target: string; selesaiTanggal: string | null }>(tindak: readonly T[]): T[] {
  return [...tindak].sort((a, b) => {
    if (a.selesaiTanggal && b.selesaiTanggal) return b.selesaiTanggal.localeCompare(a.selesaiTanggal);
    if (a.selesaiTanggal || b.selesaiTanggal) return a.selesaiTanggal ? 1 : -1;
    return a.target.localeCompare(b.target);
  });
}

/** "Lewat 3 hari", "Hari ini", "5 hari lagi"; lebih jauh dari sebulan tidak disebut. */
export function jarakTarget(target: string, hariIni: string): string {
  const sisa = selisihHari(hariIni, target);
  if (sisa < 0) return `Lewat ${-sisa} hari`;
  if (sisa === 0) return "Hari ini";
  return sisa <= 31 ? `${sisa} hari lagi` : "";
}

/** Hanya keterangan: lebih dari separuh yang diundang (K10). */
export const kuorumTercapai = (hadir: number, diundang: number): boolean => hadir * 2 > diundang;

export type SyaratNotula = { kunci: "notulis" | "peserta" | "agenda"; label: string; beres: boolean };
type IsiNotula = {
  notulis: string;
  peserta: readonly { kehadiran: string }[];
  agenda: readonly { pembahasan: string }[];
};

/** Yang harus beres sebelum notula ditetapkan, beserta yang masih kurang (PRD §8.4 butir 5). */
export function syaratNotula(r: IsiNotula): SyaratNotula[] {
  const belumDitandai = r.peserta.filter((p) => !p.kehadiran).length;
  const belumDibahas = r.agenda.filter((a) => !a.pembahasan.trim()).length;
  return [
    { kunci: "notulis", label: r.notulis ? "Notulis sudah diisi" : "Isi nama notulis", beres: r.notulis !== "" },
    {
      kunci: "peserta",
      label:
        r.peserta.length === 0
          ? "Pilih pesertanya dan tandai kehadirannya"
          : belumDitandai > 0
            ? `Tandai kehadiran ${belumDitandai} peserta lagi`
            : "Kehadiran semua peserta sudah ditandai",
      beres: r.peserta.length > 0 && belumDitandai === 0,
    },
    {
      kunci: "agenda",
      label:
        r.agenda.length === 0
          ? "Isi agenda dan pembahasannya"
          : belumDibahas > 0
            ? `Isi pembahasan ${belumDibahas} butir agenda lagi`
            : "Semua butir agenda sudah dibahas",
      beres: r.agenda.length > 0 && belumDibahas === 0,
    },
  ];
}
/** Pindaian notula bertanda tangan menggantikan isian: rapat lama tidak perlu diketik ulang. */
export const bisaDitetapkan = (r: IsiNotula, adaPindaian: boolean): boolean => adaPindaian || syaratNotula(r).every((s) => s.beres);

/** Tanggal jadwal bulanan. Dihitung dari tanggal pertama, jadi 31 Jan → 28 Feb → 31 Mar, bukan 28 Mar. */
export const tanggalBerulang = (mulai: string, kali: number): string[] =>
  Array.from({ length: Math.min(Math.max(kali, 1), BATAS_RAPAT.berulang) }, (_, i) => tambahBulan(mulai, i));

/** Banyaknya rapat bulanan dari tanggal itu sampai Desember tahun yang sama. */
export const kaliSampaiDesember = (mulai: string): number => 13 - Number(mulai.slice(5, 7));

const KATA_BULAN = new RegExp(`(?<!\\p{L})(${NAMA_BULAN.join("|")})(?!\\p{L})( \\d{4})?`, "iu");
/** Tiap rapat berulang menyebut bulannya: "Rapat rutin" → "Rapat rutin Maret". Bulan yang sudah tertulis diganti. */
export function judulBerulang(judul: string, tanggal: string): string {
  const bulan = NAMA_BULAN[Number(tanggal.slice(5, 7)) - 1];
  if (KATA_BULAN.test(judul)) return judul.replace(KATA_BULAN, (_, __, tahun?: string) => (tahun ? `${bulan} ${tanggal.slice(0, 4)}` : bulan));
  return `${judul.trim()} ${bulan}`;
}

/** "9", "9.30", "0930", "09:30" → "09:30"; yang bukan jam → null. */
export function uraiJam(teks: string): string | null {
  const t = teks.trim().replace(/\s*(wita)?$/i, "");
  const m = /^(\d{1,2})(?:[.:](\d{2}))?$/.exec(t) ?? /^(\d{1,2})(\d{2})$/.exec(t);
  if (!m) return null;
  const [jam, menit] = [Number(m[1]), Number(m[2] ?? 0)];
  return jam < 24 && menit < 60 ? `${String(jam).padStart(2, "0")}:${String(menit).padStart(2, "0")}` : null;
}
/** "09:30" → "09.30", cara menulis jam di Indonesia. */
export const teksJam = (jam: string): string => jam.replace(":", ".");
export const rentangJam = (r: Pick<WaktuRapat, "jamMulai" | "jamSelesai">): string =>
  r.jamSelesai ? `${teksJam(r.jamMulai)}–${teksJam(r.jamSelesai)}` : teksJam(r.jamMulai);

/** Rapat dikelola pemegang izin disiplin bila terbatas atau milik Subkomite Etik dan Disiplin. */
export const rapatEtik = (r: { penyelenggara: string; terbatas: boolean }): boolean => r.terbatas || r.penyelenggara === "ETIK";
