import { ruteKegiatan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaKegiatanBaru } from "@/server/modules/komite-keperawatan/komkep.proker.schema";
import { tambahKegiatan } from "@/server/modules/komite-keperawatan/komkep.proker.ubah.service";

/** POST — tambah kegiatan beserta bulan pelaksanaannya. */
export const POST = ruteKegiatan("create", (isi, aktor) => tambahKegiatan(skemaKegiatanBaru.parse(isi), aktor));
