import { pulihkanDisiplin } from "@/server/modules/komite-keperawatan/komkep.disiplin.service";
import { ruteDisiplin } from "@/server/modules/komite-keperawatan/komkep.jaga";

export const runtime = "nodejs";

/** POST — kembalikan tindakan yang dihapus. */
export const POST = ruteDisiplin<{ id: string }>("delete", (_isi, aktor, { id }) => pulihkanDisiplin(id, aktor));
