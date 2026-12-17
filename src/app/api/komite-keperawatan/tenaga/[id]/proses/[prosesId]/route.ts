import { MODUL_KOMKEP_TENAGA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { ruteUbah } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaProsesUbah } from "@/server/modules/komite-keperawatan/komkep.schema";
import { ubahProses } from "@/server/modules/komite-keperawatan/komkep.ubah.service";

/** PATCH — perbarui tahap, kendala, atau tanggal pengurusan yang berjalan. */
export const PATCH = ruteUbah<{ id: string; prosesId: string }>(MODUL_KOMKEP_TENAGA, "update", (isi, aktor, { id, prosesId }) =>
  ubahProses(id, prosesId, skemaProsesUbah.parse(isi), aktor),
);
