import { z } from "zod";
import {
  BATAS_DISIPLIN,
  JALUR_DISIPLIN,
  JENIS_TINDAKAN,
  KATEGORI_PELANGGARAN,
  MASA_TINDAKAN,
  sifatJenis,
  TINGKAT_DISIPLIN,
  type JenisTindakan,
  type MasaTindakan,
  type TingkatDisiplin,
} from "./komkep.disiplin.constants";
import { masaIsian } from "./komkep.disiplin.isian";
import { kode, paragraf, tanggal, teks, versi, wajib } from "./komkep.schema";

/** Pemeriksa isian tindakan disiplin (komkep.disiplin.isian.ts) → nilai kolom. */

const TANGGAL_AWAL = "1980-01-01";
const tanggalWajib = (pesan: string) => tanggal.pipe(z.string({ error: pesan })).pipe(z.string().refine((s) => s >= TANGGAL_AWAL, "Periksa tahunnya."));
const LABEL_JENIS = JENIS_TINDAKAN as Record<JenisTindakan, unknown> as Record<JenisTindakan, string>;
const opsional = <K extends string>(daftar: Record<K, string>, judul: string) => z.union([kode(daftar, judul), z.literal("")], { error: `Pilih ${judul}.` });

const kolom = z.object({
  jalur: kode(JALUR_DISIPLIN, "jalurnya"),
  jenis: kode(LABEL_JENIS, "jenis tindakannya"),
  jenisTeks: teks(BATAS_DISIPLIN.jenisTeks, "Bunyi tindakannya"),
  tingkat: opsional(TINGKAT_DISIPLIN, "tingkatnya"),
  masa: opsional(MASA_TINDAKAN, "berlakunya"),
  kategori: kode(KATEGORI_PELANGGARAN, "kategori pelanggarannya"),
  tanggalSk: tanggalWajib("Isi tanggal keputusannya."),
  nomorSk: teks(BATAS_DISIPLIN.nomorSk, "Nomor surat"),
  penetap: wajib(BATAS_DISIPLIN.penetap, "Penetap"),
  mulai: tanggalWajib("Isi tanggal mulai berlakunya."),
  sampai: tanggal,
  uraian: paragraf(BATAS_DISIPLIN.uraian, "Uraian"),
});

type Kolom = z.output<typeof kolom>;

/** Kolom yang tidak tampil untuk jenis yang dipilih diabaikan, bukan ditolak: galatnya tidak akan terlihat. */
function abaikanTersembunyi(isi: unknown): unknown {
  if (typeof isi !== "object" || isi === null) return isi;
  const n: Record<string, unknown> = { ...isi };
  if (n.jenis !== "LAIN") Object.assign(n, { jenisTeks: "", tingkat: "", masa: "" });
  if (masaIsian({ jenis: String(n.jenis), masa: String(n.masa) }) !== "BERJANGKA") n.sampai = "";
  return n;
}

/** Tingkat dan masanya: menurut jenisnya, atau menurut isian untuk jenis di luar daftar. */
function lengkapi<T extends Kolom>(d: T): T & { tingkat: TingkatDisiplin | ""; masa: MasaTindakan } {
  const j = sifatJenis(d.jenis)!;
  return { ...d, tingkat: j.tingkat ?? d.tingkat, masa: (j.masa ?? d.masa) as MasaTindakan };
}

function periksa(d: Kolom, ctx: z.RefinementCtx) {
  const salah = (path: keyof Kolom, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
  const j = sifatJenis(d.jenis)!;
  if (j.jalur !== d.jalur) salah("jenis", "Jenis ini tidak ada di jalur yang dipilih.");
  if (d.jenis === "LAIN") {
    if (!/[\p{L}\p{N}]/u.test(d.jenisTeks)) salah("jenisTeks", "Tulis tindakannya seperti di surat keputusan.");
    if (!d.tingkat) salah("tingkat", "Pilih tingkatnya.");
    if (!d.masa) salah("masa", "Pilih berlakunya.");
  }
  // Teguran lisan tidak bersurat.
  if (d.jenis !== "TEGURAN_LISAN" && !/[\p{L}\p{N}]/u.test(d.nomorSk)) salah("nomorSk", "Nomor surat wajib diisi.");
  if ((j.masa ?? d.masa) === "BERJANGKA") {
    if (!d.sampai) salah("sampai", "Isi hari terakhir berlakunya.");
    else if (d.sampai < d.mulai) salah("sampai", "Tidak boleh sebelum tanggal mulai.");
  }
}

export const skemaDisiplinBaru = z.preprocess(
  abaikanTersembunyi,
  kolom
    .extend({ tenagaId: z.string().regex(/^[0-9a-z]{1,30}$/) })
    .superRefine(periksa)
    .transform(lengkapi),
);
export const skemaDisiplinUbah = z.preprocess(abaikanTersembunyi, kolom.extend({ versi }).superRefine(periksa).transform(lengkapi));
export type NilaiDisiplin = Omit<z.output<typeof skemaDisiplinUbah>, "versi">;
