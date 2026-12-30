import { MODUL_KOMKEP_PELATIHAN } from "@/server/modules/komite-keperawatan/komkep.constants";
import { ruteUbah } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaPelatihanUbah } from "@/server/modules/komite-keperawatan/komkep.pelatihan.schema";
import { ubahPelatihan } from "@/server/modules/komite-keperawatan/komkep.pelatihan.ubah.service";

/** PATCH { nama, untuk, prioritas, keterangan, versi } — dipakai formulir dan pilihan prioritas. */
export const PATCH = ruteUbah<{ id: string }>(MODUL_KOMKEP_PELATIHAN, "update", (isi, aktor, { id }) => ubahPelatihan(id, skemaPelatihanUbah.parse(isi), aktor));
