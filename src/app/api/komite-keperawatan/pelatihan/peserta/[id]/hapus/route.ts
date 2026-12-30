import { MODUL_KOMKEP_PELATIHAN } from "@/server/modules/komite-keperawatan/komkep.constants";
import { ruteUbah } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaPesertaHapus } from "@/server/modules/komite-keperawatan/komkep.pelatihan.schema";
import { keluarkanPeserta } from "@/server/modules/komite-keperawatan/komkep.pelatihan.ubah.service";

/** POST { versi, alasan } — alasannya wajib bila orangnya sudah dilatih. */
export const POST = ruteUbah<{ id: string }>(MODUL_KOMKEP_PELATIHAN, "delete", (isi, aktor, { id }) => keluarkanPeserta(id, skemaPesertaHapus.parse(isi), aktor));
