import { ruteKegiatan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { batalkanRapat } from "@/server/modules/komite-keperawatan/komkep.rapat.ubah.service";
import { skemaAlasan } from "@/server/modules/komite-keperawatan/komkep.schema";

/** POST { alasan, versi } — rapat tidak jadi; hubungannya ke program kerja ikut dilepas. */
export const POST = ruteKegiatan<{ id: string }>("update", (isi, aktor, { id }) => batalkanRapat(id, skemaAlasan.parse(isi), aktor));
