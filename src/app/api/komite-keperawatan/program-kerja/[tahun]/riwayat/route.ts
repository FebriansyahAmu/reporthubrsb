import { fail, ok, tanpaCache } from "@/server/lib/http";
import { MODUL_KOMKEP_KEGIATAN } from "@/server/modules/komite-keperawatan/komkep.constants";
import { skemaTahunAlamat } from "@/server/modules/komite-keperawatan/komkep.proker.schema";
import { riwayatProker } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { authorize } from "@/server/rbac/guard";

/** GET — riwayat penetapan, kegiatan, dan jadwal satu tahun. */
export async function GET(_req: Request, { params }: { params: Promise<{ tahun: string }> }) {
  try {
    await authorize(MODUL_KOMKEP_KEGIATAN);
    return tanpaCache(ok(await riwayatProker(skemaTahunAlamat.parse((await params).tahun))));
  } catch (err) {
    return tanpaCache(fail(err));
  }
}
