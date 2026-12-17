import { NextRequest } from "next/server";
import { rl311QuerySchema } from "@/server/modules/rl311/rl311.schema";
import { getRl311 } from "@/server/modules/rl311/rl311.service";
import { authorize } from "@/server/rbac/guard";
import { ok, fail, tanpaCache } from "@/server/lib/http";

export const runtime = "nodejs";

/**
 * GET /api/laporan/rl311?from&to
 * RL 3.11 (SIRS 6) Gigi dan Mulut pada periode. Read-only SIMGOS + pemetaan dari DB aplikasi.
 * Data agregat; nomor pendaftaran tidak pernah keluar dari server.
 */
export async function GET(req: NextRequest) {
  try {
    await authorize("laporan", "view");
    const input = rl311QuerySchema.parse(Object.fromEntries(req.nextUrl.searchParams));
    return tanpaCache(ok(await getRl311(input)));
  } catch (err) {
    return fail(err);
  }
}
