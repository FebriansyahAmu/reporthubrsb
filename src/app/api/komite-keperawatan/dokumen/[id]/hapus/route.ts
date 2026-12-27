import { hapusDokumen } from "@/server/modules/komite-keperawatan/komkep.dokumen.service";
import { ruteKegiatan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaAlasan } from "@/server/modules/komite-keperawatan/komkep.schema";

/** POST { alasan, versi } — sembunyikan dokumen; bisa dipulihkan. */
export const POST = ruteKegiatan<{ id: string }>("delete", (isi, aktor, { id }) => hapusDokumen(id, skemaAlasan.parse(isi), aktor));
