import { z } from "zod";
import { JENIS_INFORMASI, kosong, type IdInformasi, type TabelInformasi } from "./informasi";

/**
 * Template "Jenis & isi informasi" (RM.22): isi baku per tindakan kedokteran
 * yang bisa diterapkan ke tabel PEMBERIAN INFORMASI. Data di DB reporthub
 * (`form_rm_template_informasi`, seed: scripts/db/data/template-informasi-rm22.json).
 * Murni & aman untuk klien: dipakai service (validasi isi DB), dialog template,
 * dan uji seed.
 *
 * Diagnosis & dasar diagnosis TIDAK pernah diisi template: keduanya milik
 * pasien (diagnosis juga terisi otomatis dari SIMRS).
 */

/** Baris yang boleh diisi template (urutan = urutan formulir). */
export const ID_TEMPLATE = JENIS_INFORMASI.map((j) => j.id).filter(
  (id): id is Exclude<IdInformasi, "diagnosis" | "dasarDiagnosis"> => id !== "diagnosis" && id !== "dasarDiagnosis",
);
export type IdTemplate = (typeof ID_TEMPLATE)[number];

/** Formulir yang punya template (RM.33 rujukan bisa menyusul tanpa ubah tabel). */
export const FORM_TEMPLATE = ["RM.22"] as const;
export type FormTemplate = (typeof FORM_TEMPLATE)[number];

/** Batas = batas kolom isi informasi di skema isian (`barisInformasiSchema`). */
const MAKS_ISI = 1000;

/** Isi template: hanya baris yang boleh diisi; minimal satu baris berisi. */
export const isiTemplateSchema = z
  .strictObject(
    Object.fromEntries(ID_TEMPLATE.map((id) => [id, z.string().trim().max(MAKS_ISI).optional()])) as Record<
      IdTemplate,
      z.ZodOptional<z.ZodString>
    >,
  )
  .refine((v) => Object.values(v).some((s) => !kosong(s)), "Template harus berisi minimal satu baris informasi");
export type IsiTemplate = Partial<Record<IdTemplate, string>>;

export type TemplateInformasi = {
  kode: string;
  nama: string;
  kelompok: string;
  kataKunci: string;
  isi: IsiTemplate;
};

/* ------------------------------------------------------------- rencana */

/**
 * kosong = baris form belum berisi → diisi; sama = isinya sudah identik →
 * tak ada perubahan; beda = baris sudah berisi lain → MENIMPA (hanya bila dipilih).
 */
export type StatusBarisTemplate = "kosong" | "sama" | "beda";

export type BarisRencana = {
  id: IdTemplate;
  no: string;
  label: string;
  isiBaru: string;
  isiLama: string;
  status: StatusBarisTemplate;
};

/** Baris template yang berisi, dibandingkan dengan isi form sekarang. */
export function rencanaTemplate(informasi: TabelInformasi, isi: IsiTemplate): BarisRencana[] {
  return JENIS_INFORMASI.flatMap((j) => {
    const id = j.id as IdTemplate;
    if (!ID_TEMPLATE.includes(id)) return [];
    const isiBaru = (isi[id] ?? "").trim();
    if (!isiBaru) return [];
    const isiLama = informasi[id]?.isi ?? "";
    const status: StatusBarisTemplate = kosong(isiLama) ? "kosong" : isiLama.trim() === isiBaru ? "sama" : "beda";
    return [{ id, no: j.no, label: j.label, isiBaru, isiLama, status }];
  });
}

/** Pilihan bawaan: hanya baris kosong. Isi yang sudah ditulis petugas tidak pernah tertimpa tanpa dipilih. */
export function pilihanAwal(rencana: readonly BarisRencana[]): Set<IdTemplate> {
  return new Set(rencana.filter((b) => b.status === "kosong").map((b) => b.id));
}

/**
 * Terapkan baris terpilih. Baris yang isinya BERUBAH dilepas tanda (V)-nya:
 * penerima harus menandai ulang informasi yang baru dijelaskan.
 */
export function terapkanTemplate(
  informasi: TabelInformasi,
  isi: IsiTemplate,
  pilih: Iterable<IdTemplate>,
): TabelInformasi {
  const hasil = { ...informasi };
  for (const id of pilih) {
    const isiBaru = (isi[id] ?? "").trim();
    if (!isiBaru || !ID_TEMPLATE.includes(id)) continue;
    const lama = informasi[id] ?? { isi: "", tanda: false };
    hasil[id] = lama.isi.trim() === isiBaru ? lama : { isi: isiBaru, tanda: false };
  }
  return hasil;
}

/* ------------------------------------------------------------- cari */

/** Huruf kecil tanpa diakritik & tanda baca → pencocokan longgar ("Sectio-caesarea" = "sectio caesarea"). */
const normal = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** Semua kata kunci pencarian harus ada di nama, kelompok, kata kunci, atau nama tindakan template. */
export function cocokTemplate(t: TemplateInformasi, cari: string): boolean {
  const kata = normal(cari).split(" ").filter(Boolean);
  if (kata.length === 0) return true;
  const teks = normal([t.nama, t.kelompok, t.kataKunci, t.isi.tindakan ?? ""].join(" "));
  return kata.every((k) => teks.includes(k));
}

/** Kelompokkan dengan urutan kemunculan pertama (urutan dari server = urutan tampil). */
export function kelompokkanTemplate(daftar: readonly TemplateInformasi[]): { kelompok: string; template: TemplateInformasi[] }[] {
  const peta = new Map<string, TemplateInformasi[]>();
  for (const t of daftar) {
    const a = peta.get(t.kelompok);
    if (a) a.push(t);
    else peta.set(t.kelompok, [t]);
  }
  return [...peta].map(([kelompok, template]) => ({ kelompok, template }));
}
