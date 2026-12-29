/**
 * Aturan status kredensialing (PRD §4) — SATU-SATUNYA tempat status dihitung:
 * ringkasan, daftar, ekspor, dan presentasi semuanya memakai berkas ini sehingga
 * angkanya tidak mungkin berbeda. Fungsi murni; tanggal berupa "YYYY-MM-DD" dan
 * "hari ini" (WITA) selalu diberikan pemanggil.
 */
import {
  DAFTAR_STATUS,
  DAFTAR_TEMUAN,
  MASA_SIP_TAHUN,
  type Pendidikan,
  type Profesi,
  type StatusKerja,
  type StatusKredensial,
  type TemuanData,
} from "./komkep.constants";
import { uraiNip } from "./komkep.nip";

export type IzinRingkas = { jenis: "STR" | "SIP"; nomor: string; terbit: string | null; sampai: string | null };

/** STR dinonaktifkan atau SIP dicabut (tindakan disiplin yang tidak dibatalkan). `sampai` null = tanpa batas. */
export type HentiSip = { sebab: "STR" | "SIP"; mulai: string; sampai: string | null };

/** Data satu orang yang dibutuhkan aturan (tanpa nama). */
export type DataKredensial = {
  nip: string | null;
  profesi: Profesi;
  pendidikan: Pendidikan;
  gelarBelakang: string;
  statusKerja: StatusKerja;
  unit: { kelompok: string; pelayanan: boolean } | null;
  unitRangkap: { pelayanan: boolean } | null;
  izin: IzinRingkas[];
  hentiSip: HentiSip[];
  prosesBerjalan: boolean;
};

export type HasilStatus = {
  status: StatusKredensial;
  bertugas: boolean;
  /** SIP yang dipakai: paling akhir berlakunya. null = belum pernah ada. */
  sip: IzinRingkas | null;
  sipBerlaku: boolean;
  /** Tanggal SIP-nya belum habis, tetapi tidak boleh dipakai. Sebabnya hanya untuk pemegang izin disiplin. */
  dihentikan: boolean;
  /** Hari sampai SIP berakhir: 0 = hari ini hari terakhir, negatif = sudah lewat. */
  sisaHari: number | null;
  sedangDiurus: boolean;
  /** Bertugas di unit pelayanan tanpa SIP berlaku — walaupun sedang diurus. */
  melayaniTanpaSip: boolean;
};

const HARI = 86_400_000;
const keMs = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

export const selisihHari = (dari: string, sampai: string): number => Math.round((keMs(sampai) - keMs(dari)) / HARI);

/** Geser n bulan; tanggal yang tidak ada dijepit ke akhir bulan (31 Agu + 6 bln = 28 Feb). */
export function tambahBulan(iso: string, n: number): string {
  const [t, b, h] = iso.split("-").map(Number);
  const awal = new Date(Date.UTC(t, b - 1 + n, 1));
  const akhir = new Date(Date.UTC(awal.getUTCFullYear(), awal.getUTCMonth() + 1, 0)).getUTCDate();
  awal.setUTCDate(Math.min(h, akhir));
  return awal.toISOString().slice(0, 10);
}

export const tambahHari = (iso: string, n: number): string => new Date(keMs(iso) + n * HARI).toISOString().slice(0, 10);

/** Hari pertama SIP ini berstatus "Segera berakhir" — kebalikan syarat SEGERA di `hitungStatus`. */
export function mulaiPerpanjang(sampai: string, ambangBulan: number): string {
  let d = tambahBulan(sampai, -ambangBulan);
  // Akhir bulan dijepit (31 Agu − 6 bln = 28 Feb), jadi bisa perlu maju beberapa hari.
  while (tambahBulan(d, ambangBulan) < sampai) d = tambahHari(d, 1);
  return d;
}

/** SIP yang paling akhir berlakunya. SIP tanpa tanggal akhir tidak bisa dinilai → diabaikan. */
export function sipTerakhir(izin: readonly IzinRingkas[]): IzinRingkas | null {
  let t: IzinRingkas | null = null;
  for (const i of izin) if (i.jenis === "SIP" && i.sampai && (!t?.sampai || i.sampai > t.sampai)) t = i;
  return t;
}

/**
 * SIP yang dipakai menilai, dan apakah ia dihentikan (PRD Laporan §7.5 butir 5). Pencabutan hanya
 * mengenai SIP yang terbit sampai hari pencabutannya; yang terbit sesudahnya memulihkan status.
 * STR yang dinonaktifkan menghentikan SIP mana pun.
 */
function sipDinilai(d: DataKredensial, hariIni: string): { sip: IzinRingkas | null; henti: boolean } {
  const kini = d.hentiSip.filter((h) => h.mulai <= hariIni && (!h.sampai || h.sampai >= hariIni));
  const cabut = kini.flatMap((h) => (h.sebab === "SIP" ? [h.mulai] : [])).sort().at(-1);
  const sah = cabut === undefined ? d.izin : d.izin.filter((i) => i.terbit !== null && i.terbit > cabut);
  const sip = sipTerakhir(sah);
  return sip ? { sip, henti: kini.some((h) => h.sebab === "STR") } : { sip: sipTerakhir(d.izin), henti: true };
}

/** Aturan pertama yang cocok menang (PRD §4). */
export function hitungStatus(d: DataKredensial, hariIni: string, ambangBulan: number): HasilStatus {
  const { sip, henti } = sipDinilai(d, hariIni);
  const bertugas = d.statusKerja === "AKTIF";
  // Pada hari tanggal berakhirnya, SIP masih berlaku.
  const belumHabis = sip?.sampai != null && sip.sampai >= hariIni;
  const dihentikan = belumHabis && henti;
  const sipBerlaku = belumHabis && !henti;
  const pelayanan = Boolean(d.unit?.pelayanan || d.unitRangkap?.pelayanan);

  let status: StatusKredensial;
  if (!bertugas) status = "TIDAK_BERTUGAS";
  else if (sipBerlaku) status = sip!.sampai! <= tambahBulan(hariIni, ambangBulan) ? "SEGERA" : "AKTIF";
  else if (dihentikan) status = "TIDAK_BERLAKU";
  else if (d.prosesBerjalan) status = "PENGURUSAN";
  else status = sip ? "KEDALUWARSA" : "BELUM_ADA";

  return {
    status,
    bertugas,
    sip,
    sipBerlaku,
    dihentikan,
    sisaHari: sip?.sampai ? selisihHari(hariIni, sip.sampai) : null,
    sedangDiurus: d.prosesBerjalan,
    melayaniTanpaSip: bertugas && pelayanan && !sipBerlaku,
  };
}

/** Hal yang perlu dibereskan pada data seseorang. */
export function periksaData(d: DataKredensial, hariIni: string): TemuanData[] {
  const temuan: TemuanData[] = [];
  if (!uraiNip(d.nip)) temuan.push("NIP");
  if (!d.izin.some((i) => i.jenis === "STR" && i.nomor)) temuan.push("STR");
  const { sip } = sipDinilai(d, hariIni);
  if (sip && masaLewatBatas(sip.terbit, sip.sampai)) temuan.push("MASA_SIP");
  if (d.pendidikan === "D3" && /\bS\.?\s?(Kep|Keb|Tr|ST)\b/i.test(d.gelarBelakang)) temuan.push("PENDIDIKAN");
  if (d.statusKerja === "AKTIF" && !d.unit) temuan.push("UNIT");
  return temuan;
}

/** Masa berlaku melebihi 5 tahun (UU 17/2023 Pasal 264). */
export const masaLewatBatas = (terbit: string | null, sampai: string | null): boolean =>
  Boolean(terbit && sampai && sampai > tambahBulan(terbit, MASA_SIP_TAHUN * 12));

export const BELUM_DITEMPATKAN = "Belum ditempatkan";

export type RingkasanKredensial = {
  total: number;
  perawat: number;
  bidan: number;
  bertugas: number;
  /** Tenaga bertugas yang SIP-nya berlaku. */
  sipBerlaku: number;
  melayaniTanpaSip: number;
  sedangDiurus: number;
  /** Tanggal berakhir terdekat di antara SIP yang masih berlaku. */
  berakhirTerdekat: string | null;
  status: Record<StatusKredensial, number>;
  kelompok: { nama: string; bertugas: number; sipBerlaku: number; pelayanan: boolean }[];
  temuan: Record<TemuanData, number>;
};

const nol = <K extends string>(kunci: readonly K[]) => Object.fromEntries(kunci.map((k) => [k, 0])) as Record<K, number>;

/** Angka rekap dari seluruh tenaga. Kelompok unit hanya menghitung yang bertugas. */
export function ringkas(daftar: readonly DataKredensial[], hariIni: string, ambangBulan: number): RingkasanKredensial {
  const r: RingkasanKredensial = {
    total: daftar.length,
    perawat: 0,
    bidan: 0,
    bertugas: 0,
    sipBerlaku: 0,
    melayaniTanpaSip: 0,
    sedangDiurus: 0,
    berakhirTerdekat: null,
    status: nol(DAFTAR_STATUS),
    kelompok: [],
    temuan: nol(DAFTAR_TEMUAN),
  };
  const kelompok = new Map<string, RingkasanKredensial["kelompok"][number]>();
  for (const d of daftar) {
    const h = hitungStatus(d, hariIni, ambangBulan);
    if (d.profesi === "PERAWAT") r.perawat++;
    else r.bidan++;
    r.status[h.status]++;
    if (h.melayaniTanpaSip) r.melayaniTanpaSip++;
    if (h.sedangDiurus) r.sedangDiurus++;
    for (const t of periksaData(d, hariIni)) r.temuan[t]++;
    if (!h.bertugas) continue;
    r.bertugas++;
    const nama = d.unit?.kelompok ?? BELUM_DITEMPATKAN;
    const k = kelompok.get(nama) ?? { nama, bertugas: 0, sipBerlaku: 0, pelayanan: false };
    kelompok.set(nama, k);
    k.bertugas++;
    k.pelayanan ||= Boolean(d.unit?.pelayanan);
    if (h.sipBerlaku) {
      r.sipBerlaku++;
      k.sipBerlaku++;
      if (!r.berakhirTerdekat || h.sip!.sampai! < r.berakhirTerdekat) r.berakhirTerdekat = h.sip!.sampai;
    }
  }
  // Yang paling perlu perhatian di atas: unit pelayanan dulu, lalu kepatuhan terendah.
  r.kelompok = [...kelompok.values()].sort(
    (a, b) =>
      Number(b.pelayanan) - Number(a.pelayanan) ||
      a.sipBerlaku / a.bertugas - b.sipBerlaku / b.bertugas ||
      b.bertugas - a.bertugas,
  );
  return r;
}
