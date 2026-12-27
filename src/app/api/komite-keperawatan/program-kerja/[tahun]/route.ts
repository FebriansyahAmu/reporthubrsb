import { ruteKegiatan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaPenetapan, skemaTahunAlamat } from "@/server/modules/komite-keperawatan/komkep.proker.schema";
import { ubahPenetapan } from "@/server/modules/komite-keperawatan/komkep.proker.ubah.service";

/** PATCH { tanggal, target, versi } — target capaian dan tanggal penetapan. */
export const PATCH = ruteKegiatan<{ tahun: string }>("update", (isi, aktor, { tahun }) =>
  ubahPenetapan(skemaTahunAlamat.parse(tahun), skemaPenetapan.parse(isi), aktor),
);
