import { selesaikanDisiplin } from "@/server/modules/komite-keperawatan/komkep.disiplin.service";
import { ruteDisiplin } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaAlasan } from "@/server/modules/komite-keperawatan/komkep.schema";

export const runtime = "nodejs";

/** POST { alasan, versi } — tandai tindakannya sudah selesai. Catatannya tetap ada. */
export const POST = ruteDisiplin<{ id: string }>("update", (isi, aktor, { id }) => selesaikanDisiplin(id, skemaAlasan.parse(isi), aktor));
