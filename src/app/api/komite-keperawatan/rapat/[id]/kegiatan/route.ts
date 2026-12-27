import { ruteKegiatan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaHubungan } from "@/server/modules/komite-keperawatan/komkep.rapat.schema";
import { ubahHubungan } from "@/server/modules/komite-keperawatan/komkep.rapat.ubah.service";

/** PATCH { jadwal, versi } — jadwal program kerja yang dijalankan rapat ini; yang tidak disebut dilepas. */
export const PATCH = ruteKegiatan<{ id: string }>("update", (isi, aktor, { id }) => ubahHubungan(id, skemaHubungan.parse(isi), aktor));
