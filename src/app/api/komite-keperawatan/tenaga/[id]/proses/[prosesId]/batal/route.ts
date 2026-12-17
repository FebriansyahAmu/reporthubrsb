import { MODUL_KOMKEP_TENAGA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { ruteUbah } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaAlasan } from "@/server/modules/komite-keperawatan/komkep.schema";
import { batalkanProses } from "@/server/modules/komite-keperawatan/komkep.ubah.service";

/** POST { alasan, versi } — hentikan pengurusan yang berjalan. */
export const POST = ruteUbah<{ id: string; prosesId: string }>(MODUL_KOMKEP_TENAGA, "update", (isi, aktor, { id, prosesId }) =>
  batalkanProses(id, prosesId, skemaAlasan.parse(isi), aktor),
);
