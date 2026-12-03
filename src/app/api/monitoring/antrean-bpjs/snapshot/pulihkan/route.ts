import { NextRequest } from "next/server";
import { authorize } from "@/server/rbac/guard";
import { ok, fail, readJson } from "@/server/lib/http";
import { pulihkanSchema } from "@/server/modules/antrean/antrean.sesuai.schema";
import { pulihkanSnapshot } from "@/server/modules/antrean/antrean.sesuai.service";

export const runtime = "nodejs";

/**
 * POST /api/monitoring/antrean-bpjs/snapshot/pulihkan  body { snapshotId }
 * Pulihkan (rollback) sesi penyesuaian — tulis kembali nilai TANGGAL lama ke
 * SIMGOS (guard nilai) & tandai snapshot DIPULIHKAN. RBAC update.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await authorize("monitoring.antrean-bpjs", "update");
    const { snapshotId } = pulihkanSchema.parse(await readJson(req));
    const data = await pulihkanSnapshot(snapshotId, user);
    return ok(data);
  } catch (err) {
    return fail(err);
  }
}
