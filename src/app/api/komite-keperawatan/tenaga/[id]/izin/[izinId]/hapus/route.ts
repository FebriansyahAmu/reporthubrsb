import { MODUL_KOMKEP_TENAGA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { ruteUbah } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaAlasan } from "@/server/modules/komite-keperawatan/komkep.schema";
import { hapusIzin } from "@/server/modules/komite-keperawatan/komkep.ubah.service";

/** POST { alasan, versi } — tandai STR/SIP terhapus; bisa dipulihkan. */
export const POST = ruteUbah<{ id: string; izinId: string }>(MODUL_KOMKEP_TENAGA, "delete", (isi, aktor, { id, izinId }) =>
  hapusIzin(id, izinId, skemaAlasan.parse(isi), aktor),
);
