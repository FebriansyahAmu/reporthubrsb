import { skemaDisiplinUbah } from "@/server/modules/komite-keperawatan/komkep.disiplin.schema";
import { ubahDisiplin } from "@/server/modules/komite-keperawatan/komkep.disiplin.service";
import { ruteDisiplin } from "@/server/modules/komite-keperawatan/komkep.jaga";

export const runtime = "nodejs";

/** PATCH { tindakan, keterangan, …isian surat SP-2, versi } — perbaiki catatan dan suratnya. */
export const PATCH = ruteDisiplin<{ id: string }>("update", (isi, aktor, { id }) => ubahDisiplin(id, skemaDisiplinUbah.parse(isi), aktor));
