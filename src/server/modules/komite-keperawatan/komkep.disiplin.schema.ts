import { z } from "zod";
import { bakukanTindakan } from "./komkep.disiplin.aturan";
import { BATAS_DISIPLIN, BATAS_SP2, KOLOM_DISIPLIN, KOLOM_SP2, type KOLOM_SP2 as Kolom } from "./komkep.disiplin.constants";
import { uraiJam } from "./komkep.rapat.aturan";
import { paragraf, tanggal, versi, wajib } from "./komkep.schema";
import { tingkatSp, type NilaiSp2 } from "./komkep.sp2";

/** Pemeriksa isian tindakan disiplin → nilai kolom. */
const kolom = z.object({
  tindakan: wajib(BATAS_DISIPLIN.tindakan, KOLOM_DISIPLIN.tindakan).transform(bakukanTindakan),
  keterangan: paragraf(BATAS_DISIPLIN.keterangan, KOLOM_DISIPLIN.keterangan),
});

const kolomSp2 = z.object({
  urut: z
    .string()
    .trim()
    .regex(/^\d{1,4}$/, "Tulis angkanya saja, misalnya 03.")
    .transform(Number)
    .pipe(z.number().min(1, "Mulai dari 01.")),
  pelanggaran: wajib(BATAS_SP2.pelanggaran, KOLOM_SP2.pelanggaran),
  nomorSp1: wajib(BATAS_SP2.nomorSp1, KOLOM_SP2.nomorSp1),
  hadapTanggal: tanggal.pipe(z.string({ error: "Isi tanggal menghadapnya." })),
  hadapJam: z.string().transform((s, ctx) => {
    const jam = uraiJam(s);
    if (jam) return jam;
    ctx.addIssue("Tulis jamnya seperti 09.00.");
    return z.NEVER;
  }),
  hadapTempat: wajib(BATAS_SP2.hadapTempat, KOLOM_SP2.hadapTempat),
}) satisfies z.ZodType<NilaiSp2>;

const mentah = z.string().max(500).default("");
/** Isian suratnya ikut terkirim untuk tindakan apa pun; baru diperiksa bila suratnya memang dibuat. */
const isianSurat = { buatSurat: z.enum(["ya", ""]).default(""), urut: mentah, pelanggaran: mentah, nomorSp1: mentah, hadapTanggal: mentah, hadapJam: mentah, hadapTempat: mentah };
type Mentah = z.output<typeof kolom> & Record<keyof typeof Kolom, string>;

/** `sp2` null = tanpa surat. */
function pisahkanSurat<T extends Mentah>({ buatSurat, urut, pelanggaran, nomorSp1, hadapTanggal, hadapJam, hadapTempat, ...d }: T, ctx: z.RefinementCtx) {
  if (!buatSurat || tingkatSp(d.tindakan) !== 2) return { ...d, sp2: null };
  const surat = kolomSp2.safeParse({ urut, pelanggaran, nomorSp1, hadapTanggal, hadapJam, hadapTempat });
  if (surat.success) return { ...d, sp2: surat.data };
  for (const { path, message } of surat.error.issues) ctx.addIssue({ code: "custom", path, message });
  return z.NEVER;
}

export const skemaDisiplinBaru = kolom
  .extend({ ...isianSurat, tenagaId: z.string().regex(/^[0-9a-z]{1,30}$/), tahunFormulir: z.number().int().optional() })
  .transform(pisahkanSurat);
export const skemaDisiplinUbah = kolom.extend({ ...isianSurat, versi }).transform(pisahkanSurat);
export type NilaiDisiplin = z.output<typeof kolom>;
