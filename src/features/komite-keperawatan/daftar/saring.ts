/**
 * Saringan daftar tenaga — fungsi murni. Saringannya hidup di alamat halaman (bisa
 * dibagikan, tidak hilang saat kembali dari detail). Kata kunci pencarian sengaja
 * TIDAK ditulis ke alamat: isinya nama, NIP, atau nomor SIP (PRD §9).
 */
import { tambahBulan, tambahHari } from "@/server/modules/komite-keperawatan/komkep.aturan";
import {
  DAFTAR_STATUS,
  KEPEGAWAIAN,
  PROFESI,
  TEMUAN_DATA,
  type Kepegawaian,
  type Profesi,
  type StatusKredensial,
  type TemuanData,
} from "@/server/modules/komite-keperawatan/komkep.constants";
import { tanggalAda } from "@/server/modules/komite-keperawatan/komkep.nip";
import type { BarisTenaga, UnitRingkas } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";

export const PATH_TENAGA = "/komite-keperawatan/tenaga";
export const PATH_TERHAPUS = `${PATH_TENAGA}/terhapus`;
export const PER_HALAMAN = 25;

export const PERLU_TINDAKAN = {
  TANPA_SIP: "Melayani tanpa SIP berlaku",
  BELUM_DIURUS: "SIP perlu diurus, belum dimulai",
  DIURUS: "SIP sedang diurus",
} as const;
export type Perhatian = keyof typeof PERLU_TINDAKAN | TemuanData;

/** Saringan tindakan disiplin, di luar tahun pencatatannya. Hanya untuk pemegang izinnya. */
export const CATATAN_DISIPLIN = {
  BERJALAN: "Belum selesai",
  PERNAH: "Pernah mendapat tindakan",
  BELUM: "Belum pernah",
} as const;

export const URUTAN = {
  nama: { naik: "Nama A–Z", turun: "Nama Z–A" },
  berakhir: { naik: "SIP paling dekat berakhir", turun: "SIP paling lama berlaku" },
  unit: { naik: "Unit", turun: "Unit, dari belakang" },
} as const;
export type Urutan = keyof typeof URUTAN;
export const ARAH = ["naik", "turun"] as const;
export type Arah = (typeof ARAH)[number];

export type SaringTenaga = {
  status: StatusKredensial | "";
  profesi: Profesi | "";
  /** ID unit, nama kelompok unit, atau `BELUM_DITEMPATKAN`. */
  unit: string;
  kepegawaian: Kepegawaian | "";
  /** Kunci `CATATAN_DISIPLIN` atau tahun pencatatan. */
  disiplin: string;
  /** Rentang tanggal berakhirnya SIP, inklusif; "" = tak berbatas. */
  dari: string;
  sampai: string;
  perhatian: Perhatian | "";
  urut: Urutan;
  arah: Arah;
  hal: number;
};

export const SARING_BAWAAN: SaringTenaga = {
  status: "",
  profesi: "",
  unit: "",
  kepegawaian: "",
  disiplin: "",
  dari: "",
  sampai: "",
  perhatian: "",
  urut: "nama",
  arah: "naik",
  hal: 1,
};

export const TANPA_UNIT = "belum";

type Sumber = { get(k: string): string | null };

const salahSatu = <K extends string>(v: string | null, daftar: readonly K[]): K | "" => daftar.find((k) => k === v) ?? "";
const kunci = <K extends string>(o: Record<K, unknown>) => Object.keys(o) as K[];
const SEMUA_PERHATIAN = [...kunci(PERLU_TINDAKAN), ...kunci(TEMUAN_DATA)];

/**
 * Baca saringan dari alamat; nilai yang tidak dikenal jatuh ke bawaan. `disiplinSah` kosong bagi
 * yang tidak berizin: saringan itu di alamat yang dibagikan kepadanya diabaikan.
 */
export function uraiSaring(s: Sumber, unitSah: ReadonlySet<string>, disiplinSah: ReadonlySet<string> = new Set()): SaringTenaga {
  const tanggal = (k: string) => {
    const v = s.get(k) ?? "";
    return tanggalAda(v) ? v : "";
  };
  const unit = s.get("unit") ?? "";
  const disiplin = s.get("disiplin") ?? "";
  const hal = Number(s.get("hal"));
  return {
    status: salahSatu(s.get("status"), DAFTAR_STATUS),
    profesi: salahSatu(s.get("profesi"), kunci(PROFESI)),
    unit: unitSah.has(unit) ? unit : "",
    kepegawaian: salahSatu(s.get("kepegawaian"), kunci(KEPEGAWAIAN)),
    disiplin: disiplinSah.has(disiplin) ? disiplin : "",
    dari: tanggal("dari"),
    sampai: tanggal("sampai"),
    perhatian: salahSatu(s.get("perhatian"), SEMUA_PERHATIAN),
    urut: salahSatu(s.get("urut"), kunci(URUTAN)) || "nama",
    arah: salahSatu(s.get("arah"), ARAH) || "naik",
    hal: Number.isInteger(hal) && hal >= 1 && hal <= 10_000 ? hal : 1,
  };
}

/** Saringan → query string tanpa nilai bawaan ("" = tanpa saringan). */
export function keQuery(s: Partial<SaringTenaga>): string {
  const p = new URLSearchParams();
  for (const k of kunci(SARING_BAWAAN)) {
    const v = s[k];
    if (v !== undefined && v !== SARING_BAWAAN[k]) p.set(k, String(v));
  }
  return p.toString();
}

/** Alamat daftar yang sudah tersaring, mis. dari angka di dashboard. */
export const tautanDaftar = (s: Partial<SaringTenaga>): string => {
  const q = keQuery(s);
  return q ? `${PATH_TENAGA}?${q}` : PATH_TENAGA;
};

export const cocokUnit = (u: UnitRingkas | null, nilai: string) => u !== null && (u.id === nilai || u.kelompok === nilai);

/** Orang yang masuk saringan unit ini hanya karena merangkap di sana. */
export const hanyaMerangkap = (b: BarisTenaga, unit: string): boolean =>
  unit !== "" && unit !== TANPA_UNIT && !cocokUnit(b.unit, unit) && cocokUnit(b.rangkap, unit);

function cocokPerhatian(b: BarisTenaga, p: Perhatian): boolean {
  if (p === "TANPA_SIP") return b.melayaniTanpaSip;
  if (p === "DIURUS") return b.tahap !== null;
  if (p === "BELUM_DIURUS") return b.tahap === null && (b.status === "SEGERA" || b.status === "KEDALUWARSA" || b.status === "BELUM_ADA");
  return b.temuan.includes(p);
}

function cocokDisiplin({ disiplin: d }: BarisTenaga, nilai: string): boolean {
  if (nilai === "BELUM") return !d;
  if (nilai === "BERJALAN") return Boolean(d?.berjalan);
  return d !== undefined && (nilai === "PERNAH" || d.tahun.includes(Number(nilai)));
}

/** Semua kata harus ada di nama, NIP, atau nomor SIP. NIP boleh diketik berspasi. */
export function cocokCari(b: BarisTenaga, cari: string): boolean {
  const k = cari.trim().toLowerCase();
  if (!k) return true;
  const teks = `${b.nama} ${b.nip ?? ""} ${b.sip?.nomor ?? ""}`.toLowerCase();
  if (k.split(/\s+/).every((kata) => teks.includes(kata))) return true;
  const angka = k.replace(/[\s.]/g, "");
  return /^\d{4,}$/.test(angka) && Boolean(b.nip?.includes(angka));
}

/** Semua saringan kecuali status, supaya jumlah tiap status mengikuti saringan lain. */
function cocokSelainStatus(b: BarisTenaga, s: SaringTenaga, cari: string): boolean {
  if (s.profesi && b.profesi !== s.profesi) return false;
  if (s.kepegawaian && b.kepegawaian !== s.kepegawaian) return false;
  if (s.unit === TANPA_UNIT ? !b.temuan.includes("UNIT") : s.unit && !cocokUnit(b.unit, s.unit) && !cocokUnit(b.rangkap, s.unit)) return false;
  if (s.disiplin && !cocokDisiplin(b, s.disiplin)) return false;
  // SIP yang dihentikan sudah tidak berlaku, jadi tidak "berakhir" pada tanggalnya (sama dengan dashboard).
  if ((s.dari || s.sampai) && (!b.sip || b.dihentikan || (s.dari && b.sip.sampai < s.dari) || (s.sampai && b.sip.sampai > s.sampai))) return false;
  if (s.perhatian && !cocokPerhatian(b, s.perhatian)) return false;
  return cocokCari(b, cari);
}

export type HasilSaring = {
  /** Sesuai semua saringan, sudah terurut. */
  baris: BarisTenaga[];
  /** Jumlah per status menurut saringan lain; `SEMUA` = jumlah seluruhnya. */
  jumlah: Record<StatusKredensial | "SEMUA", number>;
  merangkap: number;
};

/** `baris` diberikan urut nama; `urutanUnit` = ID unit → posisi tampil. */
export function saringTenaga(
  baris: readonly BarisTenaga[],
  s: SaringTenaga,
  cari: string,
  urutanUnit: ReadonlyMap<string, number>,
): HasilSaring {
  const cocok = baris.filter((b) => cocokSelainStatus(b, s, cari));
  const jumlah = { SEMUA: cocok.length } as HasilSaring["jumlah"];
  for (const k of DAFTAR_STATUS) jumlah[k] = cocok.filter((b) => b.status === k).length;

  const hasil = s.status ? cocok.filter((b) => b.status === s.status) : cocok;
  // sort() stabil: di dalam nilai yang sama, urutan nama terjaga. Yang tidak punya nilainya
  // (tanpa SIP, tanpa unit) selalu di belakang, ke mana pun arahnya.
  const kali = s.arah === "turun" ? -1 : 1;
  if (s.urut === "nama") {
    if (kali < 0) hasil.reverse();
  } else if (s.urut === "berakhir") {
    hasil.sort((a, b) => (a.sip && b.sip ? kali * a.sip.sampai.localeCompare(b.sip.sampai) : Number(!a.sip) - Number(!b.sip)));
  } else {
    const posisi = (u: UnitRingkas) => urutanUnit.get(u.id) ?? 998;
    hasil.sort((a, b) => (a.unit && b.unit ? kali * (posisi(a.unit) - posisi(b.unit)) : Number(!a.unit) - Number(!b.unit)));
  }
  return { baris: hasil, jumlah, merangkap: hasil.filter((b) => hanyaMerangkap(b, s.unit)).length };
}

export type OpsiUnit = { kelompok: string; opsi: { value: string; label: string }[] };

/**
 * Pilihan unit per kelompok, hanya yang ada orangnya. Kelompok berisi beberapa unit
 * mendapat pilihan "Semua …"; nilai pilihan kelompok = nama kelompoknya.
 */
export function susunOpsiUnit(unit: readonly UnitRingkas[], baris: readonly Pick<BarisTenaga, "unit" | "rangkap">[]): OpsiUnit[] {
  const dipakai = new Set(baris.flatMap((b) => [b.unit?.id, b.rangkap?.id]));
  const kelompok = Map.groupBy(
    unit.filter((u) => dipakai.has(u.id)),
    (u) => u.kelompok,
  );
  return [...kelompok].map(([nama, isi]) => ({
    kelompok: nama,
    opsi:
      isi.length === 1
        ? [{ value: nama, label: isi[0].nama }]
        : [{ value: nama, label: `Semua ${nama}` }, ...isi.map((u) => ({ value: u.id, label: u.nama }))],
  }));
}

/** Pilihan saringan disiplin; tahunnya diambil dari catatan yang ada. */
export function opsiDisiplin(baris: readonly BarisTenaga[]): { label?: string; opsi: { value: string; label: string }[] }[] {
  const tahun = [...new Set(baris.flatMap((b) => b.disiplin?.tahun ?? []))].sort((a, b) => b - a).map(String);
  return [
    { opsi: kunci(CATATAN_DISIPLIN).map((k) => ({ value: k, label: CATATAN_DISIPLIN[k] })) },
    ...(tahun.length > 0 ? [{ label: "Tahun dicatat", opsi: tahun.map((t) => ({ value: t, label: t })) }] : []),
  ];
}

/** Pintasan rentang berakhirnya SIP. `tahun` = tahun-tahun yang ada di data. */
export function pintasanBerakhir(hariIni: string, tahun: readonly string[]): { label: string; dari: string; sampai: string }[] {
  return [
    { label: "Sudah lewat", dari: "", sampai: tambahHari(hariIni, -1) },
    ...[3, 6, 12].map((n) => ({ label: `${n} bulan ke depan`, dari: hariIni, sampai: tambahBulan(hariIni, n) })),
    ...tahun.map((t) => ({ label: t, dari: `${t}-01-01`, sampai: `${t}-12-31` })),
  ];
}

export const tahunBerakhir = (baris: readonly BarisTenaga[]): string[] =>
  [...new Set(baris.flatMap((b) => (b.sip ? [b.sip.sampai.slice(0, 4)] : [])))].sort();

/** Nomor halaman yang ditampilkan: pertama, terakhir, dan sekitar halaman aktif; `null` = lompatan. */
export function deretHalaman(hal: number, jumlah: number): (number | null)[] {
  if (jumlah <= 7) return Array.from({ length: jumlah }, (_, i) => i + 1);
  if (hal <= 4) return [1, 2, 3, 4, 5, null, jumlah];
  if (hal >= jumlah - 3) return [1, null, jumlah - 4, jumlah - 3, jumlah - 2, jumlah - 1, jumlah];
  return [1, null, hal - 1, hal, hal + 1, null, jumlah];
}
