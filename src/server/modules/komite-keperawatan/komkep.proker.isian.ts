/**
 * Isian formulir Program Kerja dan Dokumen — fungsi murni, dipakai layar dan server. Semua
 * nilai berupa teks apa adanya, sama seperti komkep.isian.ts; centang = "ya" atau "".
 */
import { keTeksTanggal } from "./komkep.isian";
import { BULAN_SINGKAT, catatanPelaksanaan, keTeksBulan, uraiBulan, type DataPelaksanaan } from "./komkep.proker.aturan";
import { labelKolomPelatihan, labelNilaiPelatihan, type PerubahanPeserta } from "./komkep.pelatihan.isian";
import { AKSI_KEGIATAN, CATATAN_PELAKSANAAN, JENIS_DOKUMEN, KELOMPOK_PROKER, type AksiKegiatan } from "./komkep.proker.constants";
import { labelKolomRapat, labelNilaiRapat } from "./komkep.rapat.isian";
import type { PerubahanTercatat } from "./komkep.riwayat";

export const KOLOM_KEGIATAN = {
  kelompok: "Kelompok",
  nama: "Nama kegiatan",
  bulan: "Bulan pelaksanaan",
  bersyarat: "Hanya bila terjadi kasus",
  perluLaporan: "Perlu laporan kegiatan",
  keterangan: "Keterangan",
} as const;
export const KOLOM_PELAKSANAAN = {
  catatan: "Pelaksanaan",
  mulai: "Tanggal pelaksanaan",
  selesai: "Sampai tanggal",
  hasil: "Hasil",
  hambatan: "Hambatan",
} as const;
export const KOLOM_PENETAPAN = { tanggal: "Tanggal penetapan", target: "Target capaian (%)" } as const;
export const KOLOM_DOKUMEN = {
  jenis: "Jenis",
  judul: "Judul",
  nomor: "Nomor",
  tanggal: "Tanggal dokumen",
  kelompok: "Subkomite",
  terbatas: "Dokumen terbatas",
} as const;

export type IsianKegiatan = Record<keyof typeof KOLOM_KEGIATAN, string>;
export type IsianPelaksanaan = Record<keyof typeof KOLOM_PELAKSANAAN, string>;
export type IsianPenetapan = Record<keyof typeof KOLOM_PENETAPAN, string>;
export type IsianDokumen = Record<keyof typeof KOLOM_DOKUMEN, string>;

const ya = (b: boolean) => (b ? "ya" : "");

type NilaiKegiatan = { kelompok: string; nama: string; bersyarat: boolean; perluLaporan: boolean; keterangan: string };
export const isianKegiatan = (k: NilaiKegiatan, bulan: readonly number[]): IsianKegiatan => ({
  kelompok: k.kelompok,
  nama: k.nama,
  bulan: keTeksBulan(bulan),
  bersyarat: ya(k.bersyarat),
  perluLaporan: ya(k.perluLaporan),
  keterangan: k.keterangan,
});
export const ISIAN_KEGIATAN_KOSONG: IsianKegiatan = { kelompok: "", nama: "", bulan: "", bersyarat: "", perluLaporan: "ya", keterangan: "" };

/** Tanggal dan catatan yang tidak berlaku untuk pilihannya dikosongkan. */
export const isianPelaksanaan = (j: DataPelaksanaan & { hasil: string; hambatan: string }): IsianPelaksanaan => ({
  catatan: catatanPelaksanaan(j),
  mulai: keTeksTanggal(j.mulai),
  selesai: keTeksTanggal(j.selesai),
  hasil: j.hasil,
  hambatan: j.hambatan,
});

export const isianPenetapan = (p: { tanggalPenetapan: string | null; targetPersen: number }): IsianPenetapan => ({
  tanggal: keTeksTanggal(p.tanggalPenetapan),
  target: String(p.targetPersen),
});

type NilaiDokumen = { jenis: string; judul: string; nomor: string; tanggal: string; kelompok: string | null; terbatas: boolean };
export const isianDokumen = (d: NilaiDokumen): IsianDokumen => ({
  jenis: d.jenis,
  judul: d.judul,
  nomor: d.nomor,
  tanggal: keTeksTanggal(d.tanggal),
  kelompok: d.kelompok ?? "",
  terbatas: ya(d.terbatas),
});

/* ----------------------------------------------------------------- riwayat */

const SEMUA_KOLOM: Record<string, string> = { ...KOLOM_KEGIATAN, ...KOLOM_PELAKSANAAN, ...KOLOM_PENETAPAN, ...KOLOM_DOKUMEN };
const labelKolomKegiatan = (kolom: string): string => SEMUA_KOLOM[kolom] ?? kolom;

/** [4, 5, 6] → "Apr, Mei, Jun". */
export const teksBulan = (bulan: readonly number[]): string => bulan.map((b) => BULAN_SINGKAT[b - 1]).join(", ");

const kelompok = (nilai: string) => KELOMPOK_PROKER[nilai as keyof typeof KELOMPOK_PROKER]?.label ?? nilai;
const centang = (nilai: string) => (nilai ? "Ya" : "Tidak");
const LABEL_NILAI: Record<string, (nilai: string) => string> = {
  kelompok,
  bulan: (nilai) => teksBulan(uraiBulan(nilai) ?? []) || nilai,
  bersyarat: centang,
  perluLaporan: centang,
  terbatas: centang,
  catatan: (nilai) => CATATAN_PELAKSANAAN[nilai as keyof typeof CATATAN_PELAKSANAAN] ?? nilai,
  jenis: (nilai) => JENIS_DOKUMEN[nilai as keyof typeof JENIS_DOKUMEN] ?? nilai,
};
/** Kode di DB atau di isian → teks yang dibaca pengguna, per kolom. */
export const labelNilaiKegiatan = (kolom: string, nilai: string): string => LABEL_NILAI[kolom]?.(nilai) ?? nilai;

const teks = (v: unknown): string => (typeof v === "string" ? v : "");

type Ubah = [kolom: string, nilai: unknown][];
const pasangan = (v: unknown): Ubah => (v && typeof v === "object" ? Object.entries(v) : []);

/** Label kolom dan nilainya; beberapa kolom senama dengan kolom dokumen, tetapi artinya berbeda. */
function pelabel(aksi: string): [(kolom: string) => string, (kolom: string, nilai: string) => string] {
  if (aksi.startsWith("RAPAT_")) return [labelKolomRapat, labelNilaiRapat];
  if (/^(PELATIHAN|PESERTA)_/.test(aksi)) return [labelKolomPelatihan, labelNilaiPelatihan];
  return [labelKolomKegiatan, labelNilaiKegiatan];
}

/** Rincian PESERTA_UBAH: satu entri = orang-orang yang perubahannya sama. */
const perubahanPeserta = (v: unknown): PerubahanPeserta[] =>
  Array.isArray(v) ? v.filter((p): p is PerubahanPeserta => Array.isArray(p?.nama) && Boolean(p.ubah)) : [];

/** Baris komkep_kegiatan_log → kalimat riwayat. Rincian lama atau asing tidak membuatnya gagal. */
export function kalimatKegiatan(aksi: string, rincian: unknown): { aksi: string; keterangan: string; perubahan: PerubahanTercatat[] } {
  const r: Record<string, unknown> = rincian && typeof rincian === "object" ? { ...rincian } : {};
  const bulan = teks(r.bulan);
  const [label, nilai] = pelabel(aksi);
  const uraikan = (ubah: Ubah, nama: string[] = []) =>
    ubah.flatMap(([kolom, v]) =>
      Array.isArray(v) ? [{ kolom: nama.length ? `${label(kolom)} (${nama.join("; ")})` : label(kolom), lama: nilai(kolom, teks(v[0])), baru: nilai(kolom, teks(v[1])) }] : [],
    );
  const keterangan = [
    teks(r.nama),
    teks(r.jenis) && `${labelNilaiKegiatan("jenis", teks(r.jenis))}: ${teks(r.judul)}`,
    bulan && labelNilaiKegiatan("bulan", bulan),
    typeof r.dari === "number" && `Disalin dari ${r.dari}`,
    teks(r.tanggal) && `Tanggal penetapan ${teks(r.tanggal)}`,
    teks(r.rapat) && `Rapat tanggal ${teks(r.rapat)}`,
    teks(r.ringkas),
  ].filter(Boolean);
  return {
    aksi: AKSI_KEGIATAN[aksi as AksiKegiatan] ?? aksi,
    keterangan: [keterangan.join(", "), teks(r.alasan) && `Alasan: ${teks(r.alasan)}`].filter(Boolean).join(". "),
    perubahan: [...uraikan(pasangan(r.ubah)), ...perubahanPeserta(r.peserta).flatMap((p) => uraikan(pasangan(p.ubah), p.nama))],
  };
}
