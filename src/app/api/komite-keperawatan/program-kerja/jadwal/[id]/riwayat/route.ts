import { fail, ok, tanpaCache } from "@/server/lib/http";
import { MODUL_KOMKEP_KEGIATAN } from "@/server/modules/komite-keperawatan/komkep.constants";
import { aksesDisiplin } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { riwayatJadwal } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { authorize } from "@/server/rbac/guard";

/** GET — riwayat pelaksanaan dan berkas satu jadwal. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await authorize(MODUL_KOMKEP_KEGIATAN);
    return tanpaCache(ok(await riwayatJadwal((await params).id, await aksesDisiplin(user))));
  } catch (err) {
    return tanpaCache(fail(err));
  }
}
