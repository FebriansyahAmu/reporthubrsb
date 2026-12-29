import { hapusDisiplin } from "@/server/modules/komite-keperawatan/komkep.disiplin.service";
import { ruteDisiplin } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaAlasan } from "@/server/modules/komite-keperawatan/komkep.schema";

export const runtime = "nodejs";

/** POST { alasan, versi } — hapus catatan yang salah. Bisa dipulihkan. */
export const POST = ruteDisiplin<{ id: string }>("delete", (isi, aktor, { id }) => hapusDisiplin(id, skemaAlasan.parse(isi), aktor));
