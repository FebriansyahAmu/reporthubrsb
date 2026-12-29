import type { NextRequest } from "next/server";
import { fail, ok, tanpaCache } from "@/server/lib/http";
import { unggahBerkasSip } from "@/server/modules/komite-keperawatan/komkep.berkas.service";
import { MODUL_KOMKEP_TENAGA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { aktorKomkep, bacaUnggahan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { authorize } from "@/server/rbac/guard";

export const runtime = "nodejs";

/** POST multipart { berkas } — unggah atau ganti scan SIP. Jenis file ditentukan dari isinya (PDF/JPG/PNG). */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string; izinId: string }> }) {
  try {
    const user = await authorize(MODUL_KOMKEP_TENAGA, "update");
    const berkas = await bacaUnggahan(req, user);
    const { id, izinId } = await params;
    return tanpaCache(ok(await unggahBerkasSip(id, izinId, berkas, aktorKomkep(user, req))));
  } catch (err) {
    return tanpaCache(fail(err));
  }
}
