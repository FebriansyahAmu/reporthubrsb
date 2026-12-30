import { MODUL_KOMKEP_PELATIHAN } from "@/server/modules/komite-keperawatan/komkep.constants";
import { ruteUbah } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaPesertaBaru } from "@/server/modules/komite-keperawatan/komkep.pelatihan.schema";
import { tambahPeserta } from "@/server/modules/komite-keperawatan/komkep.pelatihan.ubah.service";

/** POST { tenaga: string[], tahun } — beberapa orang sekaligus, seluruhnya atau tidak sama sekali. */
export const POST = ruteUbah<{ id: string }>(MODUL_KOMKEP_PELATIHAN, "create", (isi, aktor, { id }) => tambahPeserta(id, skemaPesertaBaru.parse(isi), aktor));
