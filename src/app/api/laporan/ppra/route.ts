import { NextRequest } from "next/server";
import { MODUL_PPRA } from "@/server/modules/ppra/ppra.constants";
import { ppraQuerySchema } from "@/server/modules/ppra/ppra.schema";
import { getPpra } from "@/server/modules/ppra/ppra.service";
import { authorize } from "@/server/rbac/guard";
import { ok, fail, tanpaCache } from "@/server/lib/http";

export const runtime = "nodejs";

/**
 * GET /api/laporan/ppra?from&to[&layanan][&obat][&cari][&halaman]
 * Satu halaman resep antibiotik per pasien. Read-only SIMGOS + pengaturan obat dari DB aplikasi.
 */
export async function GET(req: NextRequest) {
  try {
    await authorize(MODUL_PPRA, "view");
    const input = ppraQuerySchema.parse(Object.fromEntries(req.nextUrl.searchParams));
    return tanpaCache(ok(await getPpra(input)));
  } catch (err) {
    return fail(err);
  }
}
