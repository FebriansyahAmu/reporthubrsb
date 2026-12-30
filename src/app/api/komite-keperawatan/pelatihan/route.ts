import { MODUL_KOMKEP_PELATIHAN } from "@/server/modules/komite-keperawatan/komkep.constants";
import { ruteUbah } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaPelatihanBaru } from "@/server/modules/komite-keperawatan/komkep.pelatihan.schema";
import { tambahPelatihan } from "@/server/modules/komite-keperawatan/komkep.pelatihan.ubah.service";

/** POST { nama, untuk, prioritas, keterangan } */
export const POST = ruteUbah(MODUL_KOMKEP_PELATIHAN, "create", (isi, aktor) => tambahPelatihan(skemaPelatihanBaru.parse(isi), aktor));
