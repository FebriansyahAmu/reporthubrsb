import { MODUL_KOMKEP_PENGATURAN } from "@/server/modules/komite-keperawatan/komkep.constants";
import { ruteUbah } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaUnitUbah } from "@/server/modules/komite-keperawatan/komkep.schema";
import { ubahUnit } from "@/server/modules/komite-keperawatan/komkep.ubah.service";

/** PATCH — ubah nama, kelompok, sifat, atau keaktifan unit. */
export const PATCH = ruteUbah<{ id: string }>(MODUL_KOMKEP_PENGATURAN, "update", (isi, aktor, { id }) =>
  ubahUnit(id, skemaUnitUbah.parse(isi), aktor),
);
