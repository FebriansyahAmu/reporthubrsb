/**
 * Angka dashboard & presentasi (PRD §8.1) — fungsi murni di atas `ringkas` dan
 * `hitungStatus` (komkep.aturan.ts), jadi angkanya sama dengan daftar tenaga.
 * Nama orang hanya ikut bila pemanggil meminta (`sertakanNama`, pemegang izin tenaga).
 */
import { BELUM_DITEMPATKAN, hitungStatus, ringkas, selisihHari, tambahBulan, type DataKredensial, type RingkasanKredensial } from "./komkep.aturan";
import { KEPEGAWAIAN, PENDIDIKAN, PROFESI, type Kepegawaian, type Profesi } from "./komkep.constants";

export type DataDasbor = DataKredensial & {
  kepegawaian: Kepegawaian;
  jabatan: string;
  /** Hanya dipakai untuk daftar "paling dekat berakhir". */
  orang: { id: string; nama: string; unit: string | null };
};

/** `unit` = nama kelompok unit, atau BELUM_DITEMPATKAN. "" = semua. */
export type SaringDasbor = { profesi: Profesi | ""; unit: string };
export const SARING_DASBOR_KOSONG: SaringDasbor = { profesi: "", unit: "" };

export type BarisKomposisi = { kode: string; label: string; n: number };

export type Dasbor = RingkasanKredensial & {
  /** Seluruh tenaga sebelum disaring (0 = belum ada data sama sekali). */
  totalSemua: number;
  saring: SaringDasbor;
  /** Kelompok unit yang bisa dipilih (dari seluruh data, bukan yang tersaring). */
  opsiUnit: string[];
  /** 24 bulan mulai bulan ini: SIP terakhir yang masih berlaku, dipecah di ambang "Segera berakhir". */
  berakhirPerBulan: { bulan: string; dalamAmbang: number; kemudian: number }[];
  /** Mulai tahun ini; SIP terakhir yang masih berlaku. */
  berakhirPerTahun: { tahun: string; n: number }[];
  /** SIP berlaku yang berakhir dalam 1/3/6/12 bulan (yang bertugas). */
  berakhirDalam: { bulan: number; n: number }[];
  /** Kelompok unit tempat orang melayani tanpa SIP berlaku. */
  tanpaSipPerUnit: { nama: string; n: number; diurus: number }[];
  /** "Segera berakhir" yang pengurusannya belum dimulai. */
  segeraBelumDiurus: number;
  komposisi: { profesi: BarisKomposisi[]; pendidikan: BarisKomposisi[]; kepegawaian: BarisKomposisi[]; jenjang: BarisKomposisi[] };
  /** null = pembaca tidak boleh melihat nama. */
  terdekat: { id: string; nama: string; unit: string | null; sampai: string; sisaHari: number; diurus: boolean }[] | null;
};

/** Jenjang jabatan fungsional, urut keterampilan lalu keahlian. */
export const JENJANG = ["Terampil", "Mahir", "Penyelia", "Ahli Pertama", "Ahli Muda", "Ahli Madya", "Ahli Utama"] as const;
export const TANPA_JENJANG = "Tanpa jenjang";

/** "Perawat Ahli Pertama" → "Ahli Pertama"; "Bidan Madya" dibaca Ahli Madya. */
export function jenjangDari(jabatan: string): string {
  const j = jabatan.toLowerCase();
  if (/\bpertama\b/.test(j)) return "Ahli Pertama";
  if (/\bmuda\b/.test(j)) return "Ahli Muda";
  if (/\bmadya\b/.test(j)) return "Ahli Madya";
  if (/\butama\b/.test(j)) return "Ahli Utama";
  if (/\bpenyelia\b/.test(j)) return "Penyelia";
  if (/\bmahir\b/.test(j)) return "Mahir";
  if (/\bterampil\b/.test(j)) return "Terampil";
  return TANPA_JENJANG;
}

export const kelompokDari = (d: DataKredensial): string => d.unit?.kelompok ?? BELUM_DITEMPATKAN;

/** Kelompok unit yang ada: unit pelayanan dulu, lalu nama; "Belum ditempatkan" di akhir. */
export function opsiUnitDasbor(daftar: readonly DataDasbor[]): string[] {
  const k = new Map<string, boolean>();
  for (const d of daftar) if (d.unit) k.set(d.unit.kelompok, (k.get(d.unit.kelompok) ?? false) || d.unit.pelayanan);
  const nama = [...k.entries()].sort((a, b) => Number(b[1]) - Number(a[1]) || a[0].localeCompare(b[0], "id")).map(([n]) => n);
  return daftar.some((d) => !d.unit) ? [...nama, BELUM_DITEMPATKAN] : nama;
}

/** Saringan dari alamat; nilai yang tidak dikenal jatuh ke "semua". */
export function uraiSaringDasbor(s: { get(k: string): string | null }, opsiUnit: readonly string[]): SaringDasbor {
  const profesi = s.get("profesi") ?? "";
  const unit = s.get("unit") ?? "";
  return { profesi: Object.hasOwn(PROFESI, profesi) ? (profesi as Profesi) : "", unit: opsiUnit.includes(unit) ? unit : "" };
}

export const saringOrang = <T extends DataKredensial>(semua: readonly T[], s: SaringDasbor): T[] =>
  semua.filter((d) => (!s.profesi || d.profesi === s.profesi) && (!s.unit || kelompokDari(d) === s.unit));

const bulanKe = (bulan: string, n: number) => tambahBulan(`${bulan}-01`, n).slice(0, 7);

export function hitungKomposisi<K extends string>(daftar: readonly DataDasbor[], kunci: (d: DataDasbor) => K, label: Record<string, string>, urutan: readonly string[]): BarisKomposisi[] {
  const n = new Map<string, number>();
  for (const d of daftar) n.set(kunci(d), (n.get(kunci(d)) ?? 0) + 1);
  return urutan.filter((k) => n.has(k)).map((k) => ({ kode: k, label: label[k] ?? k, n: n.get(k)! }));
}

export function susunDasbor(
  semua: readonly DataDasbor[],
  saring: SaringDasbor,
  hariIni: string,
  ambangBulan: number,
  opsi: { sertakanNama: boolean; batasTerdekat?: number },
): Dasbor {
  const daftar = saringOrang(semua, saring);
  const r = ringkas(daftar, hariIni, ambangBulan);
  const batasAmbang = tambahBulan(hariIni, ambangBulan);
  const bulanIni = hariIni.slice(0, 7);
  const bulan = Array.from({ length: 24 }, (_, i) => ({ bulan: bulanKe(bulanIni, i), dalamAmbang: 0, kemudian: 0 }));
  const iBulan = new Map(bulan.map((b, i) => [b.bulan, i]));
  const perTahun = new Map<string, number>();
  const dalam = [1, 3, 6, 12].map((b) => ({ bulan: b, batas: tambahBulan(hariIni, b), n: 0 }));
  const tanpaSip = new Map<string, { nama: string; n: number; diurus: number }>();
  const terdekat: NonNullable<Dasbor["terdekat"]> = [];
  let segeraBelumDiurus = 0;

  for (const d of daftar) {
    const h = hitungStatus(d, hariIni, ambangBulan);
    if (h.status === "SEGERA" && !h.sedangDiurus) segeraBelumDiurus++;
    if (h.melayaniTanpaSip) {
      const k = kelompokDari(d);
      const t = tanpaSip.get(k) ?? { nama: k, n: 0, diurus: 0 };
      t.n++;
      if (h.sedangDiurus) t.diurus++;
      tanpaSip.set(k, t);
    }
    if (!h.sipBerlaku) continue;
    const sampai = h.sip!.sampai!;
    // Grafik & per tahun menghitung semua SIP berlaku (sama dengan saringan "SIP berakhir" di daftar).
    const i = iBulan.get(sampai.slice(0, 7));
    if (i != null) bulan[i][sampai <= batasAmbang ? "dalamAmbang" : "kemudian"]++;
    perTahun.set(sampai.slice(0, 4), (perTahun.get(sampai.slice(0, 4)) ?? 0) + 1);
    if (!h.bertugas) continue;
    for (const w of dalam) if (sampai <= w.batas) w.n++;
    if (opsi.sertakanNama) {
      terdekat.push({ id: d.orang.id, nama: d.orang.nama, unit: d.orang.unit, sampai, sisaHari: selisihHari(hariIni, sampai), diurus: h.sedangDiurus });
    }
  }
  terdekat.sort((a, b) => a.sampai.localeCompare(b.sampai) || a.nama.localeCompare(b.nama, "id"));

  return {
    ...r,
    totalSemua: semua.length,
    saring,
    opsiUnit: opsiUnitDasbor(semua),
    berakhirPerBulan: bulan,
    berakhirPerTahun: [...perTahun.entries()].sort().map(([tahun, n]) => ({ tahun, n })),
    berakhirDalam: dalam.map(({ bulan: b, n }) => ({ bulan: b, n })),
    tanpaSipPerUnit: [...tanpaSip.values()].sort((a, b) => b.n - a.n || a.nama.localeCompare(b.nama, "id")),
    segeraBelumDiurus,
    komposisi: {
      profesi: hitungKomposisi(daftar, (d) => d.profesi, PROFESI, Object.keys(PROFESI)),
      pendidikan: hitungKomposisi(daftar, (d) => d.pendidikan, PENDIDIKAN, Object.keys(PENDIDIKAN)),
      kepegawaian: hitungKomposisi(daftar, (d) => d.kepegawaian, KEPEGAWAIAN, Object.keys(KEPEGAWAIAN)),
      jenjang: hitungKomposisi(daftar, (d) => jenjangDari(d.jabatan), {}, [...JENJANG, TANPA_JENJANG]),
    },
    terdekat: opsi.sertakanNama ? terdekat.slice(0, opsi.batasTerdekat ?? 8) : null,
  };
}
