import { ruteKegiatan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { bukaNotula } from "@/server/modules/komite-keperawatan/komkep.rapat.ubah.service";
import { skemaAlasan } from "@/server/modules/komite-keperawatan/komkep.schema";

/** POST { alasan, versi } — buka notula yang sudah ditetapkan. */
export const POST = ruteKegiatan<{ id: string }>("update", (isi, aktor, { id }) => bukaNotula(id, skemaAlasan.parse(isi), aktor));
