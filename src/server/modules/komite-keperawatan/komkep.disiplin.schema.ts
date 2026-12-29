import { z } from "zod";
import { bakukanTindakan } from "./komkep.disiplin.aturan";
import { BATAS_DISIPLIN, KOLOM_DISIPLIN } from "./komkep.disiplin.constants";
import { paragraf, versi, wajib } from "./komkep.schema";

/** Pemeriksa isian tindakan disiplin → nilai kolom. */
const kolom = z.object({
  tindakan: wajib(BATAS_DISIPLIN.tindakan, KOLOM_DISIPLIN.tindakan).transform(bakukanTindakan),
  keterangan: paragraf(BATAS_DISIPLIN.keterangan, KOLOM_DISIPLIN.keterangan),
});

export const skemaDisiplinBaru = kolom.extend({ tenagaId: z.string().regex(/^[0-9a-z]{1,30}$/) });
export const skemaDisiplinUbah = kolom.extend({ versi });
export type NilaiDisiplin = z.output<typeof kolom>;
