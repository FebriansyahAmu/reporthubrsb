import { NextRequest } from "next/server";
import { BATAS_BODY_PEMETAAN, jagaTulisPemetaan } from "@/server/modules/rl32/rl32.jaga";
import { daftarPemetaanRl319, simpanPemetaanRl319 } from "@/server/modules/rl319/rl319.pemetaan";
import { simpanPemetaanRl319Schema } from "@/server/modules/rl319/rl319.schema";
import { authorize } from "@/server/rbac/guard";
import { ok, fail, readJsonTerbatas, tanpaCache } from "@/server/lib/http";
import { clientIp } from "@/server/lib/request";

export const runtime = "nodejs";

/** GET /api/laporan/rl319/pemetaan — cara bayar SIMGOS + pemetaannya (tersimpan/bawaan) ke baris RL 3.19. */
export async function GET() {
  try {
    await authorize("laporan.pemetaan-rl", "view");
    return tanpaCache(ok(await daftarPemetaanRl319()));
  } catch (err) {
    return fail(err);
  }
}

/**
 * PUT /api/laporan/rl319/pemetaan { perubahan: [{ penjaminId, tujuan }] }
 * `tujuan` = ID baris RL 3.19 | "kecualikan" | "kosongkan" (kembali bawaan). Tercatat di audit.
 */
export async function PUT(req: NextRequest) {
  try {
    const user = await authorize("laporan.pemetaan-rl", "update");
    jagaTulisPemetaan(req, user);
    const input = simpanPemetaanRl319Schema.parse(await readJsonTerbatas(req, BATAS_BODY_PEMETAAN));
    return tanpaCache(ok(await simpanPemetaanRl319(input, { id: user.id, nama: user.name, ip: clientIp(req) })));
  } catch (err) {
    return fail(err);
  }
}
