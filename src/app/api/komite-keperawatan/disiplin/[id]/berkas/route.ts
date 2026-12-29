import type { NextRequest } from "next/server";
import { fail, ok, tanpaCache } from "@/server/lib/http";
import { unggahSurat } from "@/server/modules/komite-keperawatan/komkep.disiplin.service";
import { aktorKomkep, bacaUnggahan, izinkanDisiplin } from "@/server/modules/komite-keperawatan/komkep.jaga";

export const runtime = "nodejs";

/** POST multipart { berkas } — unggah atau ganti surat keputusan. Jenis file ditentukan dari isinya (PDF/JPG/PNG). */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await izinkanDisiplin("update");
    const berkas = await bacaUnggahan(req, user);
    return tanpaCache(ok(await unggahSurat((await params).id, berkas, aktorKomkep(user, req))));
  } catch (err) {
    return tanpaCache(fail(err));
  }
}
