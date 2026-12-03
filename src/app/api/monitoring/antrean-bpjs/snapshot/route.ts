import { NextRequest } from "next/server";
import { authorize } from "@/server/rbac/guard";
import { ok, fail } from "@/server/lib/http";
import { snapshotQuerySchema } from "@/server/modules/antrean/antrean.sesuai.schema";
import { daftarSnapshot } from "@/server/modules/antrean/antrean.sesuai.service";

export const runtime = "nodejs";

/**
 * GET /api/monitoring/antrean-bpjs/snapshot[?tanggal=YYYY-MM-DD]
 * Riwayat sesi "Penyesuaian Task ID" (arsip untuk rollback). RBAC view.
 */
export async function GET(req: NextRequest) {
  try {
    await authorize("monitoring.antrean-bpjs", "view");
    const sp = Object.fromEntries(req.nextUrl.searchParams);
    const { tanggal } = snapshotQuerySchema.parse(sp);
    const data = await daftarSnapshot(tanggal);
    return ok(data);
  } catch (err) {
    return fail(err);
  }
}
