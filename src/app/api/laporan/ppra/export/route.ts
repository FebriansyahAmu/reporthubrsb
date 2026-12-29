import { NextRequest } from "next/server";
import { MODUL_PPRA } from "@/server/modules/ppra/ppra.constants";
import { eksporPpra } from "@/server/modules/ppra/ppra.ekspor";
import { ppraEksporSchema } from "@/server/modules/ppra/ppra.schema";
import { authorize } from "@/server/rbac/guard";
import { berkasResponse, fail } from "@/server/lib/http";
import { clientIp } from "@/server/lib/request";

export const runtime = "nodejs";

/**
 * GET /api/laporan/ppra/export?from&to[&layanan][&obat][&cari]
 * Semua baris sesuai saringan sebagai Excel, kolomnya mengikuti format tarikan data PPRA.
 * Memuat data pasien: butuh izin print, dan setiap unduhan tercatat di audit.
 */
export async function GET(req: NextRequest) {
  try {
    const user = await authorize(MODUL_PPRA, "print");
    const input = ppraEksporSchema.parse(Object.fromEntries(req.nextUrl.searchParams));
    const { bytes, nama } = await eksporPpra(input, user, clientIp(req));
    return berkasResponse(bytes, { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", nama, unduh: true });
  } catch (err) {
    return fail(err);
  }
}
