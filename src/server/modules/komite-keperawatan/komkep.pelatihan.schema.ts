import { z } from "zod";
import { BATAS_PELATIHAN, PRIORITAS, STATUS_PESERTA, UNTUK } from "./komkep.pelatihan.constants";
import { BATAS } from "./komkep.constants";
import { kode, paragraf, teks, versi, wajib } from "./komkep.schema";

/** Pemeriksa isian kebutuhan pelatihan → nilai kolom. Pesan tampil di bawah kolomnya. */

const isi = {
  nama: wajib(BATAS_PELATIHAN.nama, "Nama pelatihan"),
  untuk: kode(UNTUK, "untuk siapa pelatihannya"),
  keterangan: paragraf(BATAS_PELATIHAN.keterangan, "Keterangan"),
};
const prioritas = kode(PRIORITAS, "prioritasnya");

export const skemaPelatihanBaru = z.object({ ...isi, prioritas });
/** "" = belum dinilai: hanya isi awal yang begitu, dan boleh disimpan apa adanya. */
export const skemaPelatihanUbah = z.object({
  ...isi,
  prioritas: z.union([prioritas, z.literal("")], { error: "Pilih prioritasnya." }).transform((p) => p || null),
  versi,
});
export const skemaPelatihanHapus = z.object({ versi });

const id = z.string().regex(/^[0-9a-z]{1,30}$/, "Muat ulang halaman, lalu pilih lagi.");
/** Batas kewajarannya diperiksa layanan, yang tahu tahun berjalan. */
const tahun = z.number({ error: "Pilih tahunnya." }).int().min(1980).max(2100);
const unik = (daftar: readonly string[]) => new Set(daftar).size === daftar.length;
const banyak = `Paling banyak ${BATAS_PELATIHAN.sekaligus} orang sekali simpan.`;

export const skemaPesertaBaru = z.object({
  tenaga: z.array(id).min(1, "Pilih paling sedikit satu orang.").max(BATAS_PELATIHAN.sekaligus, banyak).refine(unik, "Ada orang yang terpilih dua kali."),
  tahun,
});

/** Tiap baris membawa versinya sendiri. Kolom yang tidak dikirim tidak berubah. */
export const skemaPesertaUbah = z.object({
  peserta: z
    .array(
      z.object({
        id,
        versi,
        status: kode(STATUS_PESERTA, "statusnya").optional(),
        tahun: tahun.optional(),
        catatan: paragraf(BATAS_PELATIHAN.catatan, "Catatan").optional(),
      }),
    )
    .min(1, "Pilih paling sedikit satu orang.")
    .max(BATAS_PELATIHAN.sekaligus, banyak)
    .refine((p) => unik(p.map((x) => x.id)), "Ada baris yang terkirim dua kali."),
});

/** Alasannya wajib bila orangnya sudah dilatih; itu diperiksa layanan, yang tahu statusnya. */
export const skemaPesertaHapus = z.object({ versi, alasan: teks(BATAS.alasan, "Alasan").default("") });

export type NilaiPelatihanBaru = z.output<typeof skemaPelatihanBaru>;
export type NilaiPelatihanUbah = z.output<typeof skemaPelatihanUbah>;
export type NilaiPesertaBaru = z.output<typeof skemaPesertaBaru>;
export type NilaiPesertaUbah = z.output<typeof skemaPesertaUbah>;
export type NilaiPesertaHapus = z.output<typeof skemaPesertaHapus>;
