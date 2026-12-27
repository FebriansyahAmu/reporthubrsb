import { ruteKegiatan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaPenetapan, skemaTahunAlamat } from "@/server/modules/komite-keperawatan/komkep.proker.schema";
import { tetapkanProker } from "@/server/modules/komite-keperawatan/komkep.proker.ubah.service";

/** POST { tanggal, target, versi } — tetapkan; perubahan jadwal sesudahnya wajib beralasan. */
export const POST = ruteKegiatan<{ tahun: string }>("update", (isi, aktor, { tahun }) =>
  tetapkanProker(skemaTahunAlamat.parse(tahun), skemaPenetapan.parse(isi), aktor),
);
