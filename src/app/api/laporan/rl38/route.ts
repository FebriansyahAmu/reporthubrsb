import { NextRequest } from "next/server";
import { rl38QuerySchema } from "@/server/modules/rl38/rl38.schema";
import { getRl38 } from "@/server/modules/rl38/rl38.service";
import { authorize } from "@/server/rbac/guard";
import { ok, fail, tanpaCache } from "@/server/lib/http";

export const runtime = "nodejs";

/**
 * GET /api/laporan/rl38?from&to
 * RL 3.8 (SIRS 6) Laboratorium pada periode. Read-only SIMGOS
 * + pemetaan pemeriksaan dari DB aplikasi.
 */
export async function GET(req: NextRequest) {
  try {
    await authorize("laporan", "view");
    const input = rl38QuerySchema.parse(Object.fromEntries(req.nextUrl.searchParams));
    return tanpaCache(ok(await getRl38(input)));
  } catch (err) {
    return fail(err);
  }
}
