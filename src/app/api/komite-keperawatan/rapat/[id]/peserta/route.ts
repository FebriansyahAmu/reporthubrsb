import { ruteKegiatan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaPeserta } from "@/server/modules/komite-keperawatan/komkep.rapat.schema";
import { ubahPeserta } from "@/server/modules/komite-keperawatan/komkep.rapat.ubah.service";

/** PATCH { peserta, versi } — daftar lengkap: yang tidak disebut dikeluarkan. */
export const PATCH = ruteKegiatan<{ id: string }>("update", (isi, aktor, { id }) => ubahPeserta(id, skemaPeserta.parse(isi), aktor));
