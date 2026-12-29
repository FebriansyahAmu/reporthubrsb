import { lanjutkanDisiplin } from "@/server/modules/komite-keperawatan/komkep.disiplin.service";
import { ruteDisiplin } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaAlasan } from "@/server/modules/komite-keperawatan/komkep.schema";

export const runtime = "nodejs";

/** POST { alasan, versi } — batalkan tanda selesai yang keliru. */
export const POST = ruteDisiplin<{ id: string }>("update", (isi, aktor, { id }) => lanjutkanDisiplin(id, skemaAlasan.parse(isi), aktor));
