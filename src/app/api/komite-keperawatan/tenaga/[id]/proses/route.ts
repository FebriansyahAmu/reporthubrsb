import { MODUL_KOMKEP_TENAGA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { ruteUbah } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaProsesBaru } from "@/server/modules/komite-keperawatan/komkep.schema";
import { mulaiProses } from "@/server/modules/komite-keperawatan/komkep.ubah.service";

/** POST — mulai pengurusan SIP (paling banyak satu yang berjalan per orang). */
export const POST = ruteUbah<{ id: string }>(MODUL_KOMKEP_TENAGA, "update", (isi, aktor, { id }) =>
  mulaiProses(id, skemaProsesBaru.parse(isi), aktor),
);
