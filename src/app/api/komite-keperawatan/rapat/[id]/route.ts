import { ruteKegiatan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaRapatUbah } from "@/server/modules/komite-keperawatan/komkep.rapat.schema";
import { ubahRapat } from "@/server/modules/komite-keperawatan/komkep.rapat.ubah.service";

/** PATCH — ubah jadwal rapat; memindahkan tanggalnya wajib beralasan. */
export const PATCH = ruteKegiatan<{ id: string }>("update", (isi, aktor, { id }) => ubahRapat(id, skemaRapatUbah.parse(isi), aktor));
