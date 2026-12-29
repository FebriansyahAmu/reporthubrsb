import { hapusSurat } from "@/server/modules/komite-keperawatan/komkep.disiplin.service";
import { ruteDisiplin } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaHapusBerkas } from "@/server/modules/komite-keperawatan/komkep.schema";

export const runtime = "nodejs";

/** POST { alasan } — hapus surat yang salah unggah. Tindakannya tetap tercatat. */
export const POST = ruteDisiplin<{ id: string }>("delete", (isi, aktor, { id }) => hapusSurat(id, skemaHapusBerkas.parse(isi).alasan, aktor));
