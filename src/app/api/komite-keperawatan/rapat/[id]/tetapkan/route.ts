import { ruteKegiatan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaVersi } from "@/server/modules/komite-keperawatan/komkep.rapat.schema";
import { tetapkanNotula } from "@/server/modules/komite-keperawatan/komkep.rapat.ubah.service";

/** POST { versi } — kunci notula; ditolak bila belum lengkap dan pindaiannya tidak ada. */
export const POST = ruteKegiatan<{ id: string }>("update", (isi, aktor, { id }) => tetapkanNotula(id, skemaVersi.parse(isi), aktor));
