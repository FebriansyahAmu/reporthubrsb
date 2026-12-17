import { MODUL_KOMKEP_TENAGA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { ruteUbah } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaTenagaBaru } from "@/server/modules/komite-keperawatan/komkep.schema";
import { tambahTenaga } from "@/server/modules/komite-keperawatan/komkep.ubah.service";

/** POST — tambah satu orang. Nama kembar → 409 berisi `senama`, sampai `orangBerbeda` dikirim. */
export const POST = ruteUbah(MODUL_KOMKEP_TENAGA, "create", (isi, aktor) =>
  tambahTenaga(skemaTenagaBaru.parse(isi), aktor),
);
