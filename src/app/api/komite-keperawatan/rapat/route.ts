import { ruteKegiatan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaRapatBaru } from "@/server/modules/komite-keperawatan/komkep.rapat.schema";
import { buatRapat } from "@/server/modules/komite-keperawatan/komkep.rapat.ubah.service";

/** POST { judul, …, agenda, salinDari, kali } — satu rapat, atau paling banyak 12 rapat bulanan sekaligus. */
export const POST = ruteKegiatan("create", (isi, aktor) => buatRapat(skemaRapatBaru.parse(isi), aktor), 32 * 1024);
