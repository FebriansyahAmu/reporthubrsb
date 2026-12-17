import { NextRequest } from "next/server";
import { simpanPemetaanRl311Schema } from "@/server/modules/rl311/rl311.schema";
import { daftarPemetaanRl311, simpanPemetaanRl311 } from "@/server/modules/rl311/rl311.pemetaan";
import { BATAS_BODY_PEMETAAN, jagaTulisPemetaan } from "@/server/modules/rl32/rl32.jaga";
import { authorize } from "@/server/rbac/guard";
import { ok, fail, readJsonTerbatas, tanpaCache } from "@/server/lib/http";
import { clientIp } from "@/server/lib/request";

export const runtime = "nodejs";

/** GET /api/laporan/rl311/pemetaan — tindakan & diagnosa poliklinik gigi + pemetaannya (tersimpan/bawaan) ke baris RL 3.11. */
export async function GET() {
  try {
    await authorize("laporan.pemetaan-rl", "view");
    return tanpaCache(ok(await daftarPemetaanRl311()));
  } catch (err) {
    return fail(err);
  }
}

/**
 * PUT /api/laporan/rl311/pemetaan { perubahan: [{ sumber, kode, tujuan }] }
 * `tujuan` = nomor baris RL 3.11 | "kecualikan" | "kosongkan" (kembali bawaan). Tercatat di audit.
 */
export async function PUT(req: NextRequest) {
  try {
    const user = await authorize("laporan.pemetaan-rl", "update");
    jagaTulisPemetaan(req, user);
    const input = simpanPemetaanRl311Schema.parse(await readJsonTerbatas(req, BATAS_BODY_PEMETAAN));
    return tanpaCache(ok(await simpanPemetaanRl311(input, { id: user.id, nama: user.name, ip: clientIp(req) })));
  } catch (err) {
    return fail(err);
  }
}
