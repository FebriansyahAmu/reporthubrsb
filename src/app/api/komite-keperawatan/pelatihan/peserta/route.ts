import { MODUL_KOMKEP_PELATIHAN } from "@/server/modules/komite-keperawatan/komkep.constants";
import { ruteUbah } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaPesertaUbah } from "@/server/modules/komite-keperawatan/komkep.pelatihan.schema";
import { ubahPeserta } from "@/server/modules/komite-keperawatan/komkep.pelatihan.ubah.service";

/** PATCH { peserta: [{ id, versi, status?, tahun?, catatan? }] } — 200 baris masih jauh di bawah 32 KB kecuali catatannya panjang. */
export const PATCH = ruteUbah(MODUL_KOMKEP_PELATIHAN, "update", (isi, aktor) => ubahPeserta(skemaPesertaUbah.parse(isi), aktor), 32 * 1024);
