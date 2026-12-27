import { ruteKegiatan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaTindak } from "@/server/modules/komite-keperawatan/komkep.rapat.schema";
import { ubahTindak } from "@/server/modules/komite-keperawatan/komkep.rapat.ubah.service";

/** PATCH { selesaiTanggal, catatan, versi } — perkembangan satu tindak lanjut, tanpa membuka notula. */
export const PATCH = ruteKegiatan<{ id: string }>("update", (isi, aktor, { id }) => ubahTindak(id, skemaTindak.parse(isi), aktor));
