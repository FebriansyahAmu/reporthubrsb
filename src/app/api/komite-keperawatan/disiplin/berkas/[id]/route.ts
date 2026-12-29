import type { NextRequest } from "next/server";
import { berkasResponse, fail, tanpaCache } from "@/server/lib/http";
import { bacaSurat } from "@/server/modules/komite-keperawatan/komkep.disiplin.service";
import { aktorKomkep, izinkanDisiplin } from "@/server/modules/komite-keperawatan/komkep.jaga";

export const runtime = "nodejs";

/** GET — surat keputusan: bawaan tampil di browser, `?mode=unduh` mengunduh. Setiap kali dibuka tercatat. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await izinkanDisiplin("view");
    const unduh = req.nextUrl.searchParams.get("mode") === "unduh";
    const f = await bacaSurat((await params).id, unduh, aktorKomkep(user, req));
    return berkasResponse(f.isi, { mime: f.mime, nama: f.nama, unduh });
  } catch (err) {
    return tanpaCache(fail(err));
  }
}
