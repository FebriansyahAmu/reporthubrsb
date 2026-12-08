import { NextRequest } from "next/server";
import { pengunjungQuerySchema } from "@/server/modules/pengunjung/pengunjung.schema";
import { getDpjpAnalisis } from "@/server/modules/pengunjung/pengunjung.service";
import { authorize } from "@/server/rbac/guard";
import { ok, fail } from "@/server/lib/http";

export const runtime = "nodejs";

/**
 * GET /api/laporan/pengunjung/dpjp?from&to[&jenis&ruangan&caraBayar&tindak]
 * Analisis per DPJP (rata-rata kunjungan per pasien & per hari praktik) atas
 * filter aktif. `page`/`pageSize` diabaikan. Read-only SIMGOS.
 */
export async function GET(req: NextRequest) {
  try {
    await authorize("laporan", "view");
    const input = pengunjungQuerySchema.parse(Object.fromEntries(req.nextUrl.searchParams));
    const data = await getDpjpAnalisis(input);
    return ok(data);
  } catch (err) {
    return fail(err);
  }
}
