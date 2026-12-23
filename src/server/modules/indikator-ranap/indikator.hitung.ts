/**
 * Perhitungan murni indikator rawat inap (tanpa I/O, diuji unit). Sumbernya daftar
 * kunjungan rawat inap; satu daftar dipakai untuk periode laporan, tren bulanan,
 * dan tiga tahun RL 1.2. Rumus: Juknis SIRS 6.3 hal. 17–18.
 */
import { rentangBulan, selisihHari, tambahHari } from "@/server/modules/rl32/rl32.periode";
import { KELOMPOK, type KunciIndikator, type MetodeHp, type SumberTt } from "./indikator.constants";
import type {
  BarisKelompok,
  BarisRuangan,
  CatatanData,
  Dasar,
  LegRanap,
  NilaiIndikator,
  RuangIndikator,
  TetapanTt,
} from "./indikator.types";

const KUNCI: KunciIndikator[] = ["bor", "alos", "bto", "toi", "ndr", "gdr"];
const min = (a: string, b: string) => (a < b ? a : b);
const maks = (a: string, b: string) => (a > b ? a : b);
/** Cara keluar SIMGOS: 6 meninggal, 7 DOA. */
const meninggal = (l: LegRanap) => l.cara === 6 || l.cara === 7;

/** Bulan "YYYY-MM" yang beririsan dengan [from, to]. */
export function bulanDalam(from: string, to: string): string[] {
  const out: string[] = [];
  for (let b = from.slice(0, 7); b <= to.slice(0, 7); b = tambahHari(`${b}-28`, 4).slice(0, 7)) out.push(b);
  return from <= to ? out : [];
}

/** Hari perawatan satu kunjungan pada [from, sampai]. */
export function hariPerawatanLeg(l: LegRanap, from: string, sampai: string, metode: MetodeHp): number {
  if (sampai < from) return 0;
  const batas = tambahHari(sampai, 1);
  const malam = Math.max(0, selisihHari(maks(l.masuk, from), l.keluar == null ? batas : min(l.keluar, batas)));
  // Hari pindah ruang milik ruang tujuan (juknis RL 3.2 butir 4), jadi hanya hari PULANG yang ditambahkan.
  const hariPulang = metode === "juknis" && !l.pindah && l.keluar != null && l.keluar >= from && l.keluar <= sampai;
  return malam + (hariPulang ? 1 : 0);
}

export const dasarKosong = (hari = 0): Dasar => ({
  tempatTidur: 0,
  hariTempatTidur: 0,
  hari,
  dirawat: 0,
  hariPerawatan: 0,
  lamaDirawat: 0,
  keluar: 0,
  mati: 0,
  matiLebih48: 0,
  dipindahkan: 0,
});

export type Rentang = { from: string; sampai: string };
export const jumlahHari = ({ from, sampai }: Rentang) => Math.max(0, selisihHari(from, sampai) + 1);

export function hitungDasar(legs: readonly LegRanap[], hariTempatTidur: number, r: Rentang, metode: MetodeHp): Dasar {
  const hari = jumlahHari(r);
  const d = { ...dasarKosong(hari), hariTempatTidur, tempatTidur: hari > 0 ? hariTempatTidur / hari : 0 };
  if (hari === 0) return d;
  for (const l of legs) {
    if (l.masuk > r.sampai || (l.keluar != null && l.keluar < r.from)) continue;
    d.dirawat++;
    d.hariPerawatan += hariPerawatanLeg(l, r.from, r.sampai, metode);
    if (l.keluar == null || l.keluar > r.sampai) continue;
    d.lamaDirawat += Math.max(0, selisihHari(l.masuk, l.keluar));
    if (l.pindah) {
      d.dipindahkan++;
      continue;
    }
    d.keluar++;
    if (meninggal(l)) {
      d.mati++;
      if ((l.jam ?? 0) >= 48) d.matiLebih48++;
    }
  }
  return d;
}

export function jumlahkanDasar(daftar: readonly Dasar[], hari: number): Dasar {
  const out = dasarKosong(hari);
  for (const d of daftar) {
    for (const k of ["hariTempatTidur", "dirawat", "hariPerawatan", "lamaDirawat", "keluar", "mati", "matiLebih48", "dipindahkan"] as const) out[k] += d[k];
  }
  out.tempatTidur = hari > 0 ? out.hariTempatTidur / hari : 0;
  return out;
}

export function hitungNilai(d: Dasar): NilaiIndikator {
  const adaTt = d.hariTempatTidur > 0;
  const perKeluar = (n: number) => (d.keluar > 0 ? n / d.keluar : null);
  return {
    bor: adaTt ? (d.hariPerawatan * 100) / d.hariTempatTidur : null,
    alos: perKeluar(d.lamaDirawat),
    bto: adaTt ? d.keluar / d.tempatTidur : null,
    toi: adaTt ? perKeluar(d.hariTempatTidur - d.hariPerawatan) : null,
    ndr: perKeluar(d.matiLebih48 * 1000),
    gdr: perKeluar(d.mati * 1000),
  };
}

/** Baris 77: jumlah nilai yang terisi ÷ banyaknya yang terisi. Kelompok tanpa TT dan tanpa pasien tidak ikut. */
export function rataRataTerisi(daftar: readonly NilaiIndikator[]): NilaiIndikator {
  return Object.fromEntries(
    KUNCI.map((k) => {
      const isi = daftar.map((n) => n[k]).filter((v): v is number => v != null);
      return [k, isi.length ? isi.reduce((a, b) => a + b, 0) / isi.length : null];
    }),
  ) as NilaiIndikator;
}

export type SumberJumlahTt = {
  tetapan: readonly TetapanTt[];
  /** Alokasi SIMGOS (`informasi.tempat_tidur`) per ruangan per bulan. */
  sensus: ReadonlyMap<string, ReadonlyMap<string, number>>;
  /** Bed perawatan aktif di master SIMGOS saat ini. */
  master: ReadonlyMap<string, number>;
};

/** Tetapan yang berlaku pada bulan itu (yang mulai paling akhir ≤ bulan). */
export function tetapanBerlaku(tetapan: readonly TetapanTt[], ruangan: string, bulan: string): TetapanTt | null {
  let t: TetapanTt | null = null;
  for (const x of tetapan) if (x.ruanganId === ruangan && x.mulai <= bulan && (!t || x.mulai > t.mulai)) t = x;
  return t;
}

export function tempatTidurBawaan(s: SumberJumlahTt, ruangan: string, bulan: string): { jumlah: number; sumber: Exclude<SumberTt, "tetapan"> } {
  const sensus = s.sensus.get(ruangan)?.get(bulan);
  return sensus != null ? { jumlah: sensus, sumber: "sensus-simgos" } : { jumlah: s.master.get(ruangan) ?? 0, sumber: "master" };
}

/** Jumlah TT satu ruang pada satu bulan: ditetapkan petugas → alokasi SIMGOS awal bulan → master SIMGOS. */
export function tempatTidurBulan(s: SumberJumlahTt, ruangan: string, bulan: string): { jumlah: number; sumber: SumberTt } {
  const t = tetapanBerlaku(s.tetapan, ruangan, bulan);
  return t?.jumlah != null ? { jumlah: t.jumlah, sumber: "tetapan" } : tempatTidurBawaan(s, ruangan, bulan);
}

/** Σ TT × hari. TT tiap bulan = alokasi awal bulan itu (juknis RL 3.2 butir 18). */
export function hariTempatTidur(s: SumberJumlahTt, ruangan: string, { from, sampai }: Rentang): number {
  let n = 0;
  for (const b of bulanDalam(from, sampai)) {
    const { from: awal, to: akhir } = rentangBulan(Number(b.slice(0, 4)), Number(b.slice(5, 7)));
    n += tempatTidurBulan(s, ruangan, b).jumlah * jumlahHari({ from: maks(from, awal), sampai: min(sampai, akhir) });
  }
  return n;
}

export type MasukanSusun = {
  legs: readonly LegRanap[];
  ruang: readonly RuangIndikator[];
  tt: SumberJumlahTt;
  rentang: Rentang;
  metode: MetodeHp;
};

const kelompokkanLeg = (legs: readonly LegRanap[]) => {
  const m = new Map<string, LegRanap[]>();
  for (const l of legs) {
    const xs = m.get(l.ruangan);
    if (xs) xs.push(l);
    else m.set(l.ruangan, [l]);
  }
  return m;
};

/** Baris per ruang yang dilaporkan; dasar semua hitungan lain. */
function barisRuang({ legs, ruang, tt, rentang, metode }: MasukanSusun): BarisRuangan[] {
  const perRuang = kelompokkanLeg(legs);
  return ruang.flatMap((r) => {
    if (r.kelompok == null) return [];
    const dasar = hitungDasar(perRuang.get(r.id) ?? [], hariTempatTidur(tt, r.id, rentang), rentang, metode);
    return [{ ...r, kelompok: r.kelompok, sumberTt: tempatTidurBulan(tt, r.id, rentang.sampai.slice(0, 7)).sumber, dasar, nilai: hitungNilai(dasar) }];
  });
}

/** Seluruh rumah sakit pada satu rentang (untuk tren dan RL 1.2). */
export function hitungTotal(m: MasukanSusun): { dasar: Dasar; nilai: NilaiIndikator } {
  const dasar = jumlahkanDasar(barisRuang(m).map((r) => r.dasar), jumlahHari(m.rentang));
  return { dasar, nilai: hitungNilai(dasar) };
}

export function susunIndikator(m: MasukanSusun): {
  kelompok: BarisKelompok[];
  rataRata: NilaiIndikator;
  total: { dasar: Dasar; nilai: NilaiIndikator };
  ruangan: BarisRuangan[];
  catatan: CatatanData;
} {
  const hari = jumlahHari(m.rentang);
  const ruangan = barisRuang(m).filter((r) => r.aktif || r.dasar.dirawat > 0 || r.dasar.hariTempatTidur > 0);
  const kelompok = KELOMPOK.map((k) => {
    const dasar = jumlahkanDasar(ruangan.filter((r) => r.kelompok === k.id).map((r) => r.dasar), hari);
    return { ...k, dasar, nilai: hitungNilai(dasar) };
  });
  const dasar = jumlahkanDasar(ruangan.map((r) => r.dasar), hari);

  const { from, sampai } = m.rentang;
  const dilaporkan = new Set(ruangan.map((r) => r.id));
  const iris = m.legs.filter((l) => l.masuk <= sampai && (l.keluar == null || l.keluar >= from));
  const legLaporan = iris.filter((l) => dilaporkan.has(l.ruangan));
  const adaPasien = new Set(iris.map((l) => l.ruangan));
  return {
    kelompok,
    rataRata: rataRataTerisi(kelompok.map((k) => k.nilai)),
    total: { dasar, nilai: hitungNilai(dasar) },
    ruangan,
    catatan: {
      tanpaCaraPulang: legLaporan.filter((l) => l.keluar != null && l.keluar <= sampai && !l.pindah && l.cara == null).length,
      hariDiLuarRl32: legLaporan.filter((l) => !l.bedRl32).reduce((n, l) => n + hariPerawatanLeg(l, from, sampai, "sensus"), 0),
      tanpaTempatTidur: ruangan.filter((r) => r.dasar.dirawat > 0 && r.dasar.hariTempatTidur === 0).map((r) => r.nama),
      dikecualikan: m.ruang.filter((r) => r.kelompok == null && adaPasien.has(r.id)).map((r) => r.nama),
      tebakan: ruangan.filter((r) => r.tebakan && r.dasar.dirawat > 0).map((r) => r.nama),
    },
  };
}
