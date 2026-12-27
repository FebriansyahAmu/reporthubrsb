import { ruteKegiatan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaPelaksanaan } from "@/server/modules/komite-keperawatan/komkep.proker.schema";
import { catatPelaksanaan } from "@/server/modules/komite-keperawatan/komkep.proker.ubah.service";

/** PATCH { catatan, mulai, selesai, hasil, hambatan, versi } — catat pelaksanaan satu jadwal. */
export const PATCH = ruteKegiatan<{ id: string }>("update", (isi, aktor, { id }) => catatPelaksanaan(id, skemaPelaksanaan.parse(isi), aktor));
