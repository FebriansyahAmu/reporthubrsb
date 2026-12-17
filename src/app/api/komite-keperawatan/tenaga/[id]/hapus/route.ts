import { MODUL_KOMKEP_TENAGA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { ruteUbah } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaAlasan } from "@/server/modules/komite-keperawatan/komkep.schema";
import { hapusTenaga } from "@/server/modules/komite-keperawatan/komkep.ubah.service";

/** POST { alasan, versi } — tandai orang ini terhapus; bisa dipulihkan. */
export const POST = ruteUbah<{ id: string }>(MODUL_KOMKEP_TENAGA, "delete", (isi, aktor, { id }) =>
  hapusTenaga(id, skemaAlasan.parse(isi), aktor),
);
