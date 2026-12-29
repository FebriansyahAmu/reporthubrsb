import { cabutDisiplin } from "@/server/modules/komite-keperawatan/komkep.disiplin.service";
import { ruteDisiplin } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaAlasan } from "@/server/modules/komite-keperawatan/komkep.schema";

export const runtime = "nodejs";

/** POST { alasan, versi } — keputusannya dibatalkan pejabat. Catatannya tetap ada. */
export const POST = ruteDisiplin<{ id: string }>("update", (isi, aktor, { id }) => cabutDisiplin(id, skemaAlasan.parse(isi), aktor));
