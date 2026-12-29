import { skemaDisiplinBaru } from "@/server/modules/komite-keperawatan/komkep.disiplin.schema";
import { tambahDisiplin } from "@/server/modules/komite-keperawatan/komkep.disiplin.service";
import { ruteDisiplin } from "@/server/modules/komite-keperawatan/komkep.jaga";

export const runtime = "nodejs";

/** POST { tenagaId, …isian } — catat tindakan yang sudah diputuskan. Surat keputusannya menyusul lewat /[id]/berkas. */
export const POST = ruteDisiplin("create", (isi, aktor) => tambahDisiplin(skemaDisiplinBaru.parse(isi), aktor));
