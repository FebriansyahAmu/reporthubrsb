/**
 * Aturan program kerja (PRD Program Kerja §5–§6) — SATU-SATUNYA tempat keadaan jadwal,
 * keterlambatan, dan capaian dihitung. Fungsi murni; tanggal berupa "YYYY-MM-DD" dan
 * "hari ini" (WITA) selalu diberikan pemanggil.
 */
import { tambahHari } from "./komkep.aturan";
import {
  BATAS_EVALUASI_TANGGAL,
  BATAS_LAPORAN_HARI,
  type CatatanPelaksanaan,
  DAFTAR_KELOMPOK,
  type KeadaanJadwal,
  type KelompokProker,
} from "./komkep.proker.constants";

export const NAMA_BULAN = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;
export const BULAN_SINGKAT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"] as const;
/** 1–12. */
export const SEMUA_BULAN = NAMA_BULAN.map((_, i) => i + 1);

export type DataPelaksanaan = {
  mulai: string | null;
  selesai: string | null;
  nihil: boolean;
  tidakDilaksanakan: boolean;
};

const duaAngka = (n: number) => String(n).padStart(2, "0");
/** "2027-08" — bisa dibandingkan langsung dengan awalan tanggal ISO. */
export const kunciBulan = (tahun: number, bulan: number): string => `${tahun}-${duaAngka(bulan)}`;

/** Yang dicatat pengguna; keadaannya baru dihitung dari sini dan tanggal hari ini. */
export function catatanPelaksanaan(j: DataPelaksanaan): CatatanPelaksanaan {
  if (j.tidakDilaksanakan) return "TIDAK";
  if (j.nihil) return "NIHIL";
  return j.mulai ? "SELESAI" : "BELUM";
}

/** Aturan pertama yang cocok menang (PRD §5.3). */
export function keadaanJadwal(j: DataPelaksanaan, tahun: number, bulan: number, hariIni: string): KeadaanJadwal {
  const catatan = catatanPelaksanaan(j);
  if (catatan !== "BELUM") return catatan;
  const rencana = kunciBulan(tahun, bulan);
  const kini = hariIni.slice(0, 7);
  if (rencana < kini) return "TERLEWAT";
  return rencana === kini ? "BULAN_INI" : "DIRENCANAKAN";
}

export const terlaksana = (k: KeadaanJadwal): boolean => k === "SELESAI" || k === "NIHIL";

/** Dilaksanakan setelah bulan rencananya; tetap dihitung terlaksana (K17). */
export const terlambatDilaksanakan = (mulai: string | null, tahun: number, bulan: number): boolean =>
  mulai !== null && mulai.slice(0, 7) > kunciBulan(tahun, bulan);

/** ADA = sudah ada; PERLU = belum lewat batas; TERLAMBAT = lewat batas. */
export type KeadaanLaporan = "ADA" | "PERLU" | "TERLAMBAT";
const nilaiLaporan = (ada: boolean, batas: string, hariIni: string): KeadaanLaporan =>
  ada ? "ADA" : hariIni > batas ? "TERLAMBAT" : "PERLU";

/** Laporan kegiatan: hanya untuk yang benar-benar dilaksanakan (nihil tidak perlu laporan). */
export function laporanKegiatan(
  j: DataPelaksanaan,
  ada: boolean,
  hariIni: string,
): { keadaan: KeadaanLaporan; batas: string } | null {
  if (!j.mulai || catatanPelaksanaan(j) !== "SELESAI") return null;
  const batas = tambahHari(j.selesai ?? j.mulai, BATAS_LAPORAN_HARI);
  return { keadaan: nilaiLaporan(ada, batas, hariIni), batas };
}

/** Laporan evaluasi satu bulan. BELUM_WAKTUNYA = bulannya belum berakhir. */
export function laporanEvaluasi(
  tahun: number,
  bulan: number,
  ada: boolean,
  hariIni: string,
): { keadaan: KeadaanLaporan | "BELUM_WAKTUNYA"; batas: string } {
  const batas = `${bulan === 12 ? kunciBulan(tahun + 1, 1) : kunciBulan(tahun, bulan + 1)}-${duaAngka(BATAS_EVALUASI_TANGGAL)}`;
  if (!ada && kunciBulan(tahun, bulan) >= hariIni.slice(0, 7)) return { keadaan: "BELUM_WAKTUNYA", batas };
  return { keadaan: nilaiLaporan(ada, batas, hariIni), batas };
}

/** Bulan terakhir yang sudah berakhir di tahun itu: 0 = belum ada, 12 = semuanya. */
export function bulanBerakhir(tahun: number, hariIni: string): number {
  const [t, b] = hariIni.split("-").map(Number);
  return t > tahun ? 12 : t < tahun ? 0 : b - 1;
}

export type Capaian = { terlaksana: number; jumlah: number };
type JadwalHitung = { kelompok: KelompokProker; bulan: number; keadaan: KeadaanJadwal };

/** Terlaksana ÷ jadwal, dari Januari sampai bulan `sampai`. */
export function hitungCapaian(jadwal: readonly JadwalHitung[], sampai: number): Capaian {
  const dipakai = jadwal.filter((j) => j.bulan <= sampai);
  return { jumlah: dipakai.length, terlaksana: dipakai.filter((j) => terlaksana(j.keadaan)).length };
}

export type CapaianKelompok = { kelompok: KelompokProker; berjalan: Capaian; setahun: Capaian };
/** `berjalan` berhenti di bulan terakhir yang sudah berakhir, supaya tidak turun tiap awal bulan (PRD §5.4). */
export function capaianProker(jadwal: readonly JadwalHitung[], tahun: number, hariIni: string) {
  const sampai = bulanBerakhir(tahun, hariIni);
  const hitung = (j: readonly JadwalHitung[]) => ({ berjalan: hitungCapaian(j, sampai), setahun: hitungCapaian(j, 12) });
  return {
    sampai,
    ...hitung(jadwal),
    kelompok: DAFTAR_KELOMPOK.map((k): CapaianKelompok => ({ kelompok: k, ...hitung(jadwal.filter((j) => j.kelompok === k)) })),
  };
}
export type CapaianProker = ReturnType<typeof capaianProker>;

export const targetTercapai = (c: Capaian, target: number): boolean => c.terlaksana * 100 >= target * c.jumlah;

/**
 * Persen bulat; null = tidak ada jadwal. Tidak pernah dibulatkan naik melewati target atau
 * 100: 79,6% tampil 79%, bukan "80%" yang ternyata belum mencapai target.
 */
export function persenCapaian(c: Capaian, target: number): number | null {
  if (c.jumlah === 0) return null;
  const tepat = (c.terlaksana * 100) / c.jumlah;
  const bulat = Math.round(tepat);
  return bulat > tepat && (bulat === target || bulat === 100) ? bulat - 1 : bulat;
}

export type JenisTugas = "TERLEWAT" | "EVALUASI" | "LAPORAN" | "BULAN_INI";
export type Tugas = {
  jenis: JenisTugas;
  bulan: number;
  /** Tanggal paling lambat; null untuk yang tidak punya batas tersendiri. */
  batas: string | null;
  mendesak: boolean;
  jadwalId: string | null;
  kegiatan: string | null;
  kelompok: KelompokProker | null;
};

type KegiatanTugas = {
  nama: string;
  kelompok: KelompokProker;
  jadwal: readonly { id: string; bulan: number; keadaan: KeadaanJadwal; laporan: { keadaan: KeadaanLaporan; batas: string } | null }[];
};
type EvaluasiTugas = { bulan: number; keadaan: KeadaanLaporan | "BELUM_WAKTUNYA"; batas: string };

/** Yang perlu dikerjakan sekarang: yang mendesak dulu, lalu menurut bulan rencananya. */
export function susunTugas(kegiatan: readonly KegiatanTugas[], evaluasi: readonly EvaluasiTugas[]): Tugas[] {
  const tugas: Tugas[] = kegiatan.flatMap((k) =>
    k.jadwal.flatMap((j): Tugas[] => {
      const dasar = { bulan: j.bulan, jadwalId: j.id, kegiatan: k.nama, kelompok: k.kelompok };
      if (j.keadaan === "TERLEWAT") return [{ ...dasar, jenis: "TERLEWAT", batas: null, mendesak: true }];
      if (j.keadaan === "BULAN_INI") return [{ ...dasar, jenis: "BULAN_INI", batas: null, mendesak: false }];
      if (!j.laporan || j.laporan.keadaan === "ADA") return [];
      return [{ ...dasar, jenis: "LAPORAN", batas: j.laporan.batas, mendesak: j.laporan.keadaan === "TERLAMBAT" }];
    }),
  );
  for (const e of evaluasi) {
    if (e.keadaan !== "PERLU" && e.keadaan !== "TERLAMBAT") continue;
    tugas.push({ jenis: "EVALUASI", bulan: e.bulan, batas: e.batas, mendesak: e.keadaan === "TERLAMBAT", jadwalId: null, kegiatan: null, kelompok: null });
  }
  return tugas.sort((a, b) => Number(b.mendesak) - Number(a.mendesak) || a.bulan - b.bulan);
}

/** Kegiatan yang keadaannya sendiri sudah rahasia: "Selesai" berarti ada pelanggaran, "Nihil" berarti tidak (PRD §9). */
export const kegiatanRahasia = (k: { kelompok: string; bersyarat: boolean }): boolean => k.kelompok === "ETIK" && k.bersyarat;

/** "1,4,7" → [1, 4, 7]; null = ada yang bukan bulan. Kosong = []. */
export function uraiBulan(teks: string): number[] | null {
  if (!teks.trim()) return [];
  const bulan = teks.split(",").map((s) => (/^\s*\d{1,2}\s*$/.test(s) ? Number(s) : 0));
  if (bulan.some((b) => b < 1 || b > 12)) return null;
  return [...new Set(bulan)].sort((a, b) => a - b);
}
export const keTeksBulan = (bulan: readonly number[]): string => [...bulan].sort((a, b) => a - b).join(",");
