import { berlakukanDisiplin } from "@/server/modules/komite-keperawatan/komkep.disiplin.service";
import { ruteDisiplin } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaAlasan } from "@/server/modules/komite-keperawatan/komkep.schema";

export const runtime = "nodejs";

/** POST { alasan, versi } — batalkan tanda dicabut yang keliru. */
export const POST = ruteDisiplin<{ id: string }>("update", (isi, aktor, { id }) => berlakukanDisiplin(id, skemaAlasan.parse(isi), aktor));
