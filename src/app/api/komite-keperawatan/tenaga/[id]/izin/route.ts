import { MODUL_KOMKEP_TENAGA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { ruteUbah } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaIzinBaru } from "@/server/modules/komite-keperawatan/komkep.schema";
import { tambahIzin } from "@/server/modules/komite-keperawatan/komkep.ubah.service";

/** POST — catat STR/SIP baru; `proses` menutup pengurusan yang berjalan. */
export const POST = ruteUbah<{ id: string }>(MODUL_KOMKEP_TENAGA, "update", (isi, aktor, { id }) =>
  tambahIzin(id, skemaIzinBaru.parse(isi), aktor),
);
