import { NextRequest } from "next/server";
import { rl319QuerySchema } from "@/server/modules/rl319/rl319.schema";
import { getRl319 } from "@/server/modules/rl319/rl319.service";
import { authorize } from "@/server/rbac/guard";
import { ok, fail, tanpaCache } from "@/server/lib/http";

export const runtime = "nodejs";

/**
 * GET /api/laporan/rl319?from&to
 * RL 3.19 (SIRS 6) Cara Bayar pada periode. Read-only SIMGOS + pemetaan dari DB aplikasi.
 * Data agregat tanpa identitas pasien.
 */
export async function GET(req: NextRequest) {
  try {
    await authorize("laporan", "view");
    const input = rl319QuerySchema.parse(Object.fromEntries(req.nextUrl.searchParams));
    return tanpaCache(ok(await getRl319(input)));
  } catch (err) {
    return fail(err);
  }
}
