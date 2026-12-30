import { MODUL_KOMKEP_PENGATURAN } from "@/server/modules/komite-keperawatan/komkep.constants";
import { ruteUbah } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { simpanPenandatangan, skemaPenandatangan } from "@/server/modules/komite-keperawatan/komkep.pengaturan";

/** PATCH — nama dan NIP ketua komite serta direktur di laporan tahunan. */
export const PATCH = ruteUbah(MODUL_KOMKEP_PENGATURAN, "update", (isi, aktor) => simpanPenandatangan(skemaPenandatangan.parse(isi), aktor));
