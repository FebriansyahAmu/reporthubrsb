import { ruteKegiatan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaProkerBaru } from "@/server/modules/komite-keperawatan/komkep.proker.schema";
import { buatProker } from "@/server/modules/komite-keperawatan/komkep.proker.ubah.service";

/** POST { tahun, dari } — mulai program kerja satu tahun; `dari` = tahun yang disalin, null = kosong. */
export const POST = ruteKegiatan("create", (isi, aktor) => buatProker(skemaProkerBaru.parse(isi), aktor));
