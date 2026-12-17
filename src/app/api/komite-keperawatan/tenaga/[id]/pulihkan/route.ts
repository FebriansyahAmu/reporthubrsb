import { MODUL_KOMKEP_TENAGA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { ruteUbah } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { pulihkanTenaga } from "@/server/modules/komite-keperawatan/komkep.ubah.service";

/** POST {} — kembalikan orang yang dihapus. */
export const POST = ruteUbah<{ id: string }>(MODUL_KOMKEP_TENAGA, "delete", (_isi, aktor, { id }) =>
  pulihkanTenaga(id, aktor),
);
