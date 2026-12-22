import type { NextRequest } from "next/server";
import { berkasResponse, fail, tanpaCache } from "@/server/lib/http";
import { bacaBerkasSip } from "@/server/modules/komite-keperawatan/komkep.berkas.service";
import { MODUL_KOMKEP_TENAGA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { aktorKomkep } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { authorize } from "@/server/rbac/guard";

export const runtime = "nodejs";

/** GET — scan SIP: bawaan tampil di browser, `?mode=unduh` mengunduh. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await authorize(MODUL_KOMKEP_TENAGA, "view");
    const unduh = req.nextUrl.searchParams.get("mode") === "unduh";
    const f = await bacaBerkasSip((await params).id, unduh, aktorKomkep(user, req));
    return berkasResponse(f.isi, { mime: f.mime, nama: f.nama, unduh });
  } catch (err) {
    return tanpaCache(fail(err));
  }
}
