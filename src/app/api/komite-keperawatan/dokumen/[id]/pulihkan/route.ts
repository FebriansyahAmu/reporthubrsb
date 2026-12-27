import { pulihkanDokumen } from "@/server/modules/komite-keperawatan/komkep.dokumen.service";
import { ruteKegiatan } from "@/server/modules/komite-keperawatan/komkep.jaga";

/** POST — kembalikan dokumen yang dihapus. */
export const POST = ruteKegiatan<{ id: string }>("delete", (_isi, aktor, { id }) => pulihkanDokumen(id, aktor));
