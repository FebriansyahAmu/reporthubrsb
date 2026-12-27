import { ruteKegiatan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { hapusKegiatan } from "@/server/modules/komite-keperawatan/komkep.proker.ubah.service";
import { skemaAlasan } from "@/server/modules/komite-keperawatan/komkep.schema";

/** POST { alasan, versi } — hapus kegiatan yang belum punya catatan pelaksanaan atau berkas. */
export const POST = ruteKegiatan<{ id: string }>("delete", (isi, aktor, { id }) => hapusKegiatan(id, skemaAlasan.parse(isi), aktor));
