import { MODUL_KOMKEP_TENAGA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { ruteUbah } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaTenagaUbah } from "@/server/modules/komite-keperawatan/komkep.schema";
import { ubahTenaga } from "@/server/modules/komite-keperawatan/komkep.ubah.service";

/** PATCH — ubah data kepegawaian seseorang (seluruh kolom + `versi`). */
export const PATCH = ruteUbah<{ id: string }>(MODUL_KOMKEP_TENAGA, "update", (isi, aktor, { id }) =>
  ubahTenaga(id, skemaTenagaUbah.parse(isi), aktor),
);
