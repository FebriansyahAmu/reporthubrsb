import { fail, ok, tanpaCache } from "@/server/lib/http";
import { MODUL_KOMKEP_PELATIHAN } from "@/server/modules/komite-keperawatan/komkep.constants";
import { riwayatPelatihan } from "@/server/modules/komite-keperawatan/komkep.pelatihan.service";
import { authorize } from "@/server/rbac/guard";

/** GET riwayat satu pelatihan beserta pesertanya. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  try {
    await authorize(MODUL_KOMKEP_PELATIHAN);
    return tanpaCache(ok(await riwayatPelatihan((await params).id)));
  } catch (err) {
    return tanpaCache(fail(err));
  }
}
