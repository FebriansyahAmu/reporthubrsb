import { MODUL_KOMKEP_TENAGA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { ruteUbah } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { pulihkanIzin } from "@/server/modules/komite-keperawatan/komkep.ubah.service";

/** POST {} — kembalikan STR/SIP yang dihapus. */
export const POST = ruteUbah<{ id: string; izinId: string }>(MODUL_KOMKEP_TENAGA, "delete", (_isi, aktor, { id, izinId }) =>
  pulihkanIzin(id, izinId, aktor),
);
