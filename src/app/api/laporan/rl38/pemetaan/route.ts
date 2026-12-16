import { NextRequest } from "next/server";
import { simpanPemetaanRl38Schema } from "@/server/modules/rl38/rl38.schema";
import { daftarPemetaanRl38, simpanPemetaanRl38 } from "@/server/modules/rl38/rl38.pemetaan";
import { BATAS_BODY_PEMETAAN, jagaTulisPemetaan } from "@/server/modules/rl32/rl32.jaga";
import { authorize } from "@/server/rbac/guard";
import { ok, fail, readJsonTerbatas, tanpaCache } from "@/server/lib/http";
import { clientIp } from "@/server/lib/request";

export const runtime = "nodejs";

/** GET /api/laporan/rl38/pemetaan — tindakan & parameter lab + pemetaan (tersimpan/bawaan) ke baris RL 3.8. */
export async function GET() {
  try {
    await authorize("laporan.pemetaan-rl", "view");
    return tanpaCache(ok(await daftarPemetaanRl38()));
  } catch (err) {
    return fail(err);
  }
}

/**
 * PUT /api/laporan/rl38/pemetaan { perubahan: [{ tindakanId, parameterId, tujuan }] }
 * `tujuan` = ID baris RL 3.8 | "kecualikan" | "kosongkan" (kembali bawaan). Tercatat di audit.
 */
export async function PUT(req: NextRequest) {
  try {
    const user = await authorize("laporan.pemetaan-rl", "update");
    jagaTulisPemetaan(req, user);
    const input = simpanPemetaanRl38Schema.parse(await readJsonTerbatas(req, BATAS_BODY_PEMETAAN));
    return tanpaCache(ok(await simpanPemetaanRl38(input, { id: user.id, nama: user.name, ip: clientIp(req) })));
  } catch (err) {
    return fail(err);
  }
}
