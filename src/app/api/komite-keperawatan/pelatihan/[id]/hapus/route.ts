import { MODUL_KOMKEP_PELATIHAN } from "@/server/modules/komite-keperawatan/komkep.constants";
import { ruteUbah } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaPelatihanHapus } from "@/server/modules/komite-keperawatan/komkep.pelatihan.schema";
import { hapusPelatihan } from "@/server/modules/komite-keperawatan/komkep.pelatihan.ubah.service";

/** POST { versi } — ditolak selama masih ada pesertanya. */
export const POST = ruteUbah<{ id: string }>(MODUL_KOMKEP_PELATIHAN, "delete", (isi, aktor, { id }) => hapusPelatihan(id, skemaPelatihanHapus.parse(isi).versi, aktor));
