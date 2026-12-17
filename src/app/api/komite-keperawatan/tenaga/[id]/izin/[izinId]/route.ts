import { MODUL_KOMKEP_TENAGA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { ruteUbah } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaIzinUbah } from "@/server/modules/komite-keperawatan/komkep.schema";
import { ubahIzin } from "@/server/modules/komite-keperawatan/komkep.ubah.service";

/** PATCH — betulkan isi STR/SIP yang sudah dicatat. */
export const PATCH = ruteUbah<{ id: string; izinId: string }>(MODUL_KOMKEP_TENAGA, "update", (isi, aktor, { id, izinId }) =>
  ubahIzin(id, izinId, skemaIzinUbah.parse(isi), aktor),
);
