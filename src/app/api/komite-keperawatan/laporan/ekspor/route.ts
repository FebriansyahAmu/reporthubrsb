import type { NextRequest } from "next/server";
import { berkasResponse, fail, tanpaCache } from "@/server/lib/http";
import { clientIp } from "@/server/lib/request";
import { MODUL_KOMKEP } from "@/server/modules/komite-keperawatan/komkep.constants";
import { jagaEkspor } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { eksporLaporan } from "@/server/modules/komite-keperawatan/komkep.laporan.ekspor";
import { authorize } from "@/server/rbac/guard";

export const runtime = "nodejs";

const MIME = { xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", pdf: "application/pdf" } as const;

/**
 * GET `?tahun=&profesi=&unit=&format=xlsx|pdf&nama=1&disiplin=0` — laporan tahunan. Bagian yang
 * izin cetaknya tidak dipegang tidak ikut; setiap unduhan tercatat di audit.
 */
export async function GET(req: NextRequest) {
  try {
    const user = await authorize(MODUL_KOMKEP, "print");
    jagaEkspor(user);
    const { isi, nama } = await eksporLaporan(req.nextUrl.searchParams, user, clientIp(req));
    return berkasResponse(isi, { mime: MIME[nama.endsWith(".pdf") ? "pdf" : "xlsx"], nama, unduh: true });
  } catch (err) {
    return tanpaCache(fail(err));
  }
}
