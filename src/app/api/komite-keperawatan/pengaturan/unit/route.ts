import { MODUL_KOMKEP_PENGATURAN } from "@/server/modules/komite-keperawatan/komkep.constants";
import { ruteUbah } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaUnitBaru } from "@/server/modules/komite-keperawatan/komkep.schema";
import { tambahUnit } from "@/server/modules/komite-keperawatan/komkep.ubah.service";

/** POST — tambah unit penempatan. */
export const POST = ruteUbah(MODUL_KOMKEP_PENGATURAN, "update", (isi, aktor) =>
  tambahUnit(skemaUnitBaru.parse(isi), aktor),
);
