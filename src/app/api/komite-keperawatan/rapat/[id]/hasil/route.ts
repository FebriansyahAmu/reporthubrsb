import { MAKS_BODY_NOTULA, ruteKegiatan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaHasil } from "@/server/modules/komite-keperawatan/komkep.rapat.schema";
import { simpanHasil } from "@/server/modules/komite-keperawatan/komkep.rapat.ubah.service";

/** PATCH — kehadiran, agenda beserta hasilnya, dan tindak lanjut. 409 menyertakan isi terbaru untuk digabungkan. */
export const PATCH = ruteKegiatan<{ id: string }>("update", (isi, aktor, { id }) => simpanHasil(id, skemaHasil.parse(isi), aktor), MAKS_BODY_NOTULA);
