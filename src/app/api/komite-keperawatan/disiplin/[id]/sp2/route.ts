import type { NextRequest } from "next/server";
import { berkasResponse, fail, tanpaCache } from "@/server/lib/http";
import { aktorKomkep, izinkanDisiplin, jagaEkspor } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { cetakSp2 } from "@/server/modules/komite-keperawatan/komkep.sp2.service";

export const runtime = "nodejs";

/** GET — surat SP-2 (PDF): bawaan tampil di browser, `?mode=unduh` mengunduh. Setiap kali dibuka tercatat. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await izinkanDisiplin("view");
    jagaEkspor(user);
    const unduh = req.nextUrl.searchParams.get("mode") === "unduh";
    const f = await cetakSp2((await params).id, unduh, aktorKomkep(user, req));
    return berkasResponse(f.isi, { mime: "application/pdf", nama: f.nama, unduh });
  } catch (err) {
    return tanpaCache(fail(err));
  }
}
