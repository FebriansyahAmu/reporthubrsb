import { ruteKegiatan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaJadwalUbah, skemaTahunAlamat } from "@/server/modules/komite-keperawatan/komkep.proker.schema";
import { ubahJadwal } from "@/server/modules/komite-keperawatan/komkep.proker.ubah.service";

/** PATCH { kegiatan: [{ id, versi, bulan }], alasan } — bulan beberapa kegiatan sekaligus. */
export const PATCH = ruteKegiatan<{ tahun: string }>("update", (isi, aktor, { tahun }) =>
  ubahJadwal(skemaTahunAlamat.parse(tahun), skemaJadwalUbah.parse(isi), aktor),
);
