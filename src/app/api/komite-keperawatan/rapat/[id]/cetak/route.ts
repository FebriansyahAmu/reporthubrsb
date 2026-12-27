import type { NextRequest } from "next/server";
import { berkasResponse, fail, tanpaCache } from "@/server/lib/http";
import { MODUL_KOMKEP_KEGIATAN } from "@/server/modules/komite-keperawatan/komkep.constants";
import { aktorKegiatan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { cetakRapat } from "@/server/modules/komite-keperawatan/komkep.rapat.cetak";
import { skemaCetak } from "@/server/modules/komite-keperawatan/komkep.rapat.schema";
import { authorize } from "@/server/rbac/guard";

export const runtime = "nodejs";

/** GET `?jenis=notula|hadir` — PDF siap tanda tangan. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await authorize(MODUL_KOMKEP_KEGIATAN, "print");
    const jenis = skemaCetak.parse(req.nextUrl.searchParams.get("jenis"));
    const f = await cetakRapat((await params).id, jenis, await aktorKegiatan(user, req));
    return berkasResponse(f.isi, { mime: "application/pdf", nama: f.nama });
  } catch (err) {
    return tanpaCache(fail(err));
  }
}
