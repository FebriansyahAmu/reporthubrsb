/**
 * Isian formulir modul Komite Keperawatan — fungsi murni, dipakai layar dan server.
 * Semua nilai isian berupa teks apa adanya (tanggal "05/01/2026", kosong = "");
 * server yang memeriksa dan mengubahnya menjadi nilai kolom (komkep.schema.ts).
 */
import {
  JENIS_KELAMIN,
  JENIS_PROSES,
  KEPEGAWAIAN,
  PENDIDIKAN,
  PROFESI,
  STATUS_KERJA,
  TAHAP_PROSES,
} from "./komkep.constants";
import { KOLOM_DISIPLIN, KOLOM_SP2 } from "./komkep.disiplin.constants";
import { KOLOM_PENANDATANGAN } from "./komkep.penandatangan";

export const KOLOM_TENAGA = {
  gelarDepan: "Gelar depan",
  nama: "Nama",
  gelarBelakang: "Gelar belakang",
  nip: "NIP",
  jenisKelamin: "Jenis kelamin",
  tanggalLahir: "Tanggal lahir",
  profesi: "Profesi",
  pendidikan: "Pendidikan",
  kepegawaian: "Kepegawaian",
  golongan: "Pangkat/golongan",
  jabatan: "Jabatan",
  statusKerja: "Status kerja",
  unitId: "Unit",
  unitRangkapId: "Unit rangkap",
  catatan: "Catatan",
} as const;
export const KOLOM_IZIN = { nomor: "Nomor", penerbit: "Penerbit", terbit: "Tanggal terbit", sampai: "Berlaku sampai" } as const;
export const KOLOM_PROSES = {
  jenis: "Jenis pengurusan",
  tahap: "Tahap",
  mulai: "Mulai diurus",
  target: "Target selesai",
  kendala: "Kendala",
} as const;
export const KOLOM_UNIT = { nama: "Nama unit", kelompok: "Kelompok", pelayanan: "Melayani pasien", aktif: "Dipakai" } as const;

export type IsianTenaga = Record<keyof typeof KOLOM_TENAGA, string>;
export type IsianIzin = Record<keyof typeof KOLOM_IZIN, string>;
/** Formulir tambah tenaga: SIP boleh ikut dicatat (nama kolomnya tidak ada yang kembar). */
export type IsianTenagaBaru = IsianTenaga & IsianIzin;
export type IsianProses = Record<keyof typeof KOLOM_PROSES, string>;

// `nama` ada di tenaga dan unit: yang belakangan menang, jadi tenaga.
const SEMUA_KOLOM: Record<string, string> = { ...KOLOM_UNIT, ...KOLOM_IZIN, ...KOLOM_PROSES, ...KOLOM_DISIPLIN, ...KOLOM_SP2, ...KOLOM_PENANDATANGAN, ...KOLOM_TENAGA };
export const labelKolom = (kolom: string): string => SEMUA_KOLOM[kolom] ?? kolom;

/** Kode di DB → teks yang dibaca pengguna, per kolom. */
const LABEL_KODE: Record<string, Record<string, string>> = {
  jenisKelamin: JENIS_KELAMIN,
  profesi: PROFESI,
  pendidikan: PENDIDIKAN,
  kepegawaian: KEPEGAWAIAN,
  statusKerja: STATUS_KERJA,
  jenis: JENIS_PROSES,
  tahap: TAHAP_PROSES,
  pelayanan: { true: "Ya", false: "Tidak" },
  aktif: { true: "Ya", false: "Tidak" },
  buatSurat: { ya: "Dibuat", "": "Tidak dibuat" },
};
export const labelNilai = (kolom: string, nilai: string): string => LABEL_KODE[kolom]?.[nilai] ?? nilai;

export const ISIAN_TENAGA_KOSONG: IsianTenaga = {
  gelarDepan: "",
  nama: "",
  gelarBelakang: "",
  nip: "",
  jenisKelamin: "",
  tanggalLahir: "",
  profesi: "",
  pendidikan: "",
  kepegawaian: "",
  golongan: "",
  jabatan: "",
  statusKerja: "AKTIF",
  unitId: "",
  unitRangkapId: "",
  catatan: "",
};
export const ISIAN_IZIN_KOSONG: IsianIzin = { nomor: "", penerbit: "", terbit: "", sampai: "" };

/** "2026-01-05" → "05/01/2026" (bentuk isian); kosong tetap kosong. */
export const keTeksTanggal = (iso: string | null | undefined): string => (iso ? iso.split("-").reverse().join("/") : "");

/** Sisipkan garis miring saat mengetik angka saja: "05012026" → "05/01/2026". Yang sudah bergaris dibiarkan. */
export function rapikanKetikanTanggal(teks: string): string {
  if (!/^[\d/]*$/.test(teks) || /^\d{1,2}\/\d{1,2}\/\d{0,4}$/.test(teks)) return teks;
  const angka = teks.replace(/\D/g, "").slice(0, 8);
  return [angka.slice(0, 2), angka.slice(2, 4), angka.slice(4)].filter(Boolean).join("/");
}

export type PerubahanKolom = {
  kolom: string;
  /** Nilai terbaru di server. */
  kini: string;
  /** Kolom ini juga saya ubah: isian saya yang dipertahankan. */
  bentrok: boolean;
};

/**
 * Data berubah di server sewaktu formulir terbuka. Kolom yang tidak saya sentuh
 * mengikuti server; kolom yang saya ubah tetap isian saya, dan bentrokannya dilaporkan
 * agar diputuskan orangnya, bukan diam-diam oleh program.
 * `semula`: isian saat formulir dibuka, bila ada yang sudah ditebakkan; tebakan yang belum disentuh ikut mengalah.
 */
export function gabungIsian<T extends Record<string, string>>(awal: T, isian: T, kini: T, semula: T = awal): { nilai: T; berubah: PerubahanKolom[] } {
  const nilai = { ...isian };
  const berubah: PerubahanKolom[] = [];
  for (const k of Object.keys(awal) as (keyof T & string)[]) {
    if (kini[k] === awal[k]) continue;
    const bentrok = isian[k] !== semula[k] && isian[k] !== kini[k];
    if (!bentrok) nilai[k] = kini[k];
    berubah.push({ kolom: k, kini: kini[k], bentrok });
  }
  return { nilai, berubah };
}

type BolehKosong<T> = { [K in keyof T]: T[K] | null };

/** Nilai kolom (tanggal ISO, null) → teks isian. Dipakai mengisi formulir dan membandingkan perubahan. */
export function isianTenaga(t: BolehKosong<IsianTenaga>): IsianTenaga {
  const isian = { ...ISIAN_TENAGA_KOSONG };
  for (const k of Object.keys(isian) as (keyof IsianTenaga)[]) isian[k] = t[k] ?? "";
  isian.tanggalLahir = keTeksTanggal(t.tanggalLahir);
  return isian;
}
export const isianIzin = (i: BolehKosong<IsianIzin>): IsianIzin => ({
  nomor: i.nomor ?? "",
  penerbit: i.penerbit ?? "",
  terbit: keTeksTanggal(i.terbit),
  sampai: keTeksTanggal(i.sampai),
});
export const isianProses = (p: BolehKosong<IsianProses>): IsianProses => ({
  jenis: p.jenis ?? "",
  tahap: p.tahap ?? "",
  mulai: keTeksTanggal(p.mulai),
  target: keTeksTanggal(p.target),
  kendala: p.kendala ?? "",
});

/** Kolom yang berbeda → { kolom: [lama, baru] }. null = tidak ada yang berubah. */
export function bedaIsian(lama: Record<string, string>, baru: Record<string, string>): Record<string, [string, string]> | null {
  const beda = Object.keys(baru).filter((k) => lama[k] !== baru[k]);
  return beda.length > 0 ? Object.fromEntries(beda.map((k) => [k, [lama[k], baru[k]]])) : null;
}
