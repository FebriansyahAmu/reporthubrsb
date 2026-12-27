import { ruteKegiatan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaKegiatanUbah } from "@/server/modules/komite-keperawatan/komkep.proker.schema";
import { ubahKegiatan } from "@/server/modules/komite-keperawatan/komkep.proker.ubah.service";

/** PATCH — ubah kegiatan dan bulannya. */
export const PATCH = ruteKegiatan<{ id: string }>("update", (isi, aktor, { id }) => ubahKegiatan(id, skemaKegiatanUbah.parse(isi), aktor));
