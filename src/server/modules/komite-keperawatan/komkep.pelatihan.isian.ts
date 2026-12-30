/** Isian formulir kebutuhan pelatihan dan tulisannya di riwayat. Semua nilai berupa teks, sama seperti komkep.isian.ts. */
import { BELUM_DINILAI, PRIORITAS, STATUS_PESERTA, UNTUK } from "./komkep.pelatihan.constants";

export const KOLOM_PELATIHAN = { nama: "Nama pelatihan", untuk: "Untuk", prioritas: "Prioritas", keterangan: "Keterangan" } as const;
export type IsianPelatihan = Record<keyof typeof KOLOM_PELATIHAN, string>;
export const PELATIHAN_KOSONG: IsianPelatihan = { nama: "", untuk: "", prioritas: "", keterangan: "" };

export const isianPelatihan = (p: { nama: string; untuk: string; prioritas: string | null; keterangan: string }): IsianPelatihan => ({
  nama: p.nama,
  untuk: p.untuk,
  prioritas: p.prioritas ?? "",
  keterangan: p.keterangan,
});

export const KOLOM_PESERTA = { status: "Status", tahun: "Tahun", catatan: "Catatan" } as const;
export type IsianPeserta = Record<keyof typeof KOLOM_PESERTA, string>;

export const isianPeserta = (p: { status: string; tahun: number; catatan: string }): IsianPeserta => ({
  status: p.status,
  tahun: String(p.tahun),
  catatan: p.catatan,
});

const LABEL: Record<string, Record<string, string>> = { untuk: UNTUK, prioritas: { ...PRIORITAS, "": BELUM_DINILAI }, status: STATUS_PESERTA };
export const labelKolomPelatihan = (kolom: string): string => ({ ...KOLOM_PELATIHAN, ...KOLOM_PESERTA })[kolom] ?? kolom;
/** Kode di DB atau di isian → teks yang dibaca pengguna. */
export const labelNilaiPelatihan = (kolom: string, nilai: string): string => LABEL[kolom]?.[nilai] ?? nilai;

/** Rincian PESERTA_UBAH di komkep_kegiatan_log: orang-orang yang perubahannya sama persis dijadikan satu. */
export type PerubahanPeserta = { nama: string[]; ubah: Record<string, [string, string]> };

export function kelompokkanPerubahan(perubahan: readonly { nama: string; ubah: Record<string, [string, string]> }[]): PerubahanPeserta[] {
  return [...Map.groupBy(perubahan, (p) => JSON.stringify(p.ubah)).values()].map((g) => ({ nama: g.map((p) => p.nama), ubah: g[0].ubah }));
}
