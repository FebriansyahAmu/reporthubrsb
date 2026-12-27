import { z } from "zod";
import { ALASAN_MIN, BATAS } from "./komkep.constants";
import { uraiJam } from "./komkep.rapat.aturan";
import { BATAS_RAPAT, JENIS_RAPAT, KEHADIRAN, PENYELENGGARA, TANGGAL_RAPAT_AWAL, type JenisRapat, type Kehadiran, type Penyelenggara } from "./komkep.rapat.constants";
import { uraiAgenda } from "./komkep.rapat.isian";
import { paragraf, tanggal, teks, versi, wajib } from "./komkep.schema";

/** Pemeriksa isian Rapat (komkep.rapat.isian.ts) → nilai kolom. */

const id = z.string().min(1).max(30);
/** ID baris baru dibuat layar: bentuknya harus sama dengan buatan server. */
const kunci = z.string().regex(/^[0-9a-z]{16,30}$/);
const centang = z.enum(["ya", ""]).transform((s) => s === "ya");

const tanggalRapat = tanggal
  .pipe(z.string({ error: "Isi tanggal rapatnya." }))
  .pipe(z.string().refine((s) => s >= TANGGAL_RAPAT_AWAL, "Periksa tahunnya."));

const jam = z.string().transform((s, ctx) => {
  if (!s.trim()) return "";
  const j = uraiJam(s);
  if (j) return j;
  ctx.addIssue("Tulis jamnya seperti 09.00.");
  return z.NEVER;
});

const kolomRapat = z.object({
  judul: wajib(BATAS_RAPAT.judul, "Judul rapat"),
  jenis: z.enum(Object.keys(JENIS_RAPAT) as [JenisRapat], { error: "Pilih jenis rapatnya." }),
  penyelenggara: z.enum(Object.keys(PENYELENGGARA) as [Penyelenggara], { error: "Pilih penyelenggaranya." }),
  terbatas: centang,
  tanggal: tanggalRapat,
  jamMulai: jam.pipe(z.string().min(1, "Isi jam mulainya.")),
  jamSelesai: jam,
  tempat: teks(BATAS_RAPAT.tempat, "Tempat"),
  pimpinan: teks(BATAS_RAPAT.nama, "Pimpinan rapat"),
});
const periksaJam = (d: { jamMulai: string; jamSelesai: string }, ctx: z.RefinementCtx) => {
  if (d.jamSelesai && d.jamSelesai <= d.jamMulai) ctx.addIssue({ code: "custom", path: ["jamSelesai"], message: "Harus setelah jam mulai." });
};

const agenda = z
  .string()
  .max(20_000)
  .transform(uraiAgenda)
  .superRefine((butir, ctx) => {
    if (butir.length > BATAS_RAPAT.agenda) ctx.addIssue(`Paling banyak ${BATAS_RAPAT.agenda} butir agenda.`);
    if (butir.some((b) => b.length > BATAS_RAPAT.pokok)) ctx.addIssue(`Satu butir paling banyak ${BATAS_RAPAT.pokok} huruf.`);
  });

export const skemaRapatBaru = kolomRapat
  .extend({
    agenda,
    salinDari: z.string().max(30),
    kali: z
      .string()
      .regex(/^\d{1,2}$/)
      .transform(Number)
      .pipe(z.number().min(1).max(BATAS_RAPAT.berulang, `Paling banyak ${BATAS_RAPAT.berulang} rapat sekali buat.`)),
  })
  .superRefine(periksaJam);
export type NilaiRapatBaru = z.output<typeof skemaRapatBaru>;

/** Alasan hanya wajib bila tanggalnya pindah: diperiksa layanan. */
export const skemaRapatUbah = kolomRapat
  .extend({
    alasan: teks(BATAS.alasan, "Alasan")
      .refine((s) => s === "" || s.length >= ALASAN_MIN, `Tulis alasannya, paling sedikit ${ALASAN_MIN} huruf.`)
      .default(""),
    versi,
  })
  .superRefine(periksaJam);
export type NilaiRapatUbah = z.output<typeof skemaRapatUbah>;

/** Yang sudah diundang dirujuk dengan `id`, yang baru dengan `tenagaId`, tamu dengan nama dan jabatannya. */
const peserta = z.union([
  z.object({ id }).strict(),
  z.object({ tenagaId: id }).strict(),
  z.object({ nama: wajib(BATAS_RAPAT.nama, "Nama tamu"), jabatan: teks(BATAS_RAPAT.jabatan, "Jabatan") }).strict(),
]);
export const skemaPeserta = z.object({
  peserta: z.array(peserta).max(BATAS_RAPAT.peserta, `Paling banyak ${BATAS_RAPAT.peserta} peserta.`),
  versi,
});
export type NilaiPeserta = z.output<typeof skemaPeserta>;

const isian = (maks: number) => z.string().max(maks + 200);
/** Isi wajib dan target diperiksa `periksaHasil`, supaya galatnya menunjuk barisnya. */
export const skemaHasil = z.object({
  notulis: teks(BATAS_RAPAT.nama, "Nama notulis"),
  hadir: z.array(z.object({ kunci: id, kehadiran: z.enum([...(Object.keys(KEHADIRAN) as [Kehadiran]), ""]) })).max(BATAS_RAPAT.peserta),
  agenda: z
    .array(
      z.object({
        kunci,
        pokok: isian(BATAS_RAPAT.pokok).pipe(teks(BATAS_RAPAT.pokok, "Pokok bahasan")),
        pembahasan: isian(BATAS_RAPAT.pembahasan).pipe(paragraf(BATAS_RAPAT.pembahasan, "Pembahasan")),
        keputusan: isian(BATAS_RAPAT.keputusan).pipe(paragraf(BATAS_RAPAT.keputusan, "Keputusan")),
      }),
    )
    .max(BATAS_RAPAT.agenda, `Paling banyak ${BATAS_RAPAT.agenda} butir agenda.`),
  tindak: z
    .array(
      z.object({
        kunci,
        agenda: z.string().max(30),
        uraian: teks(BATAS_RAPAT.uraian, "Uraian tindak lanjut"),
        pj: teks(BATAS_RAPAT.nama, "Penanggung jawab"),
        target: z.string().trim().max(20),
      }),
    )
    .max(BATAS_RAPAT.tindak, `Paling banyak ${BATAS_RAPAT.tindak} tindak lanjut.`),
  versi,
});
export type NilaiHasil = z.output<typeof skemaHasil>;

/** Jadwal program kerja yang dijalankan rapat ini. */
export const skemaHubungan = z.object({ jadwal: z.array(id).max(50), versi });

export const skemaVersi = z.object({ versi });

export const skemaTindak = z.object({ selesaiTanggal: tanggal, catatan: paragraf(BATAS_RAPAT.catatan, "Catatan"), versi });
export type NilaiTindak = z.output<typeof skemaTindak>;

export const skemaCetak = z.enum(["notula", "hadir"]);
