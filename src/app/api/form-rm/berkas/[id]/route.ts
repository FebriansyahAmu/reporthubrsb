import type { NextRequest } from "next/server";
import { berkasResponse, fail, tanpaCache } from "@/server/lib/http";
import { aktorBerkas, MODUL_LIHAT_BERKAS } from "@/server/modules/form-rm/berkas.jaga";
import { bacaBerkasPenunjang } from "@/server/modules/form-rm/berkas.service";
import { idDariParam } from "@/server/modules/form-rm/isian.jaga";
import { authorizeAny } from "@/server/rbac/guard";

export const runtime = "nodejs";

/** GET — isi berkas penunjang: bawaan tampil di browser, `?mode=miniatur`, atau `?mode=unduh`. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await authorizeAny(MODUL_LIHAT_BERKAS, "view");
    const id = idDariParam((await params).id);
    const q = req.nextUrl.searchParams.get("mode");
    const mode = q === "miniatur" || q === "unduh" ? q : "lihat";
    const f = await bacaBerkasPenunjang(id, mode, await aktorBerkas(user, req));
    return berkasResponse(f.isi, { mime: f.mime, nama: f.nama, unduh: mode === "unduh" });
  } catch (err) {
    return tanpaCache(fail(err));
  }
}
