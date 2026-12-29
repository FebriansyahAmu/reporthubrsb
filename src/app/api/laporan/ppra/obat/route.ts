import { NextRequest } from "next/server";
import { MODUL_PPRA } from "@/server/modules/ppra/ppra.constants";
import { daftarObatPpra, simpanPetaObat } from "@/server/modules/ppra/ppra.pemetaan";
import { simpanPetaObatSchema } from "@/server/modules/ppra/ppra.schema";
import { BATAS_BODY_PEMETAAN, jagaTulisPemetaan } from "@/server/modules/rl32/rl32.jaga";
import { authorize } from "@/server/rbac/guard";
import { ok, fail, readJsonTerbatas, tanpaCache } from "@/server/lib/http";
import { clientIp } from "@/server/lib/request";

export const runtime = "nodejs";

/** GET /api/laporan/ppra/obat — semua barang obat SIMGOS dan apakah dihitung sebagai antibiotik. */
export async function GET() {
  try {
    await authorize(MODUL_PPRA, "view");
    return tanpaCache(ok(await daftarObatPpra()));
  } catch (err) {
    return fail(err);
  }
}

/** PUT /api/laporan/ppra/obat { perubahan: [{ barangId, tujuan: "hitung" | "kecualikan" | "bawaan" }] }. Tercatat di audit. */
export async function PUT(req: NextRequest) {
  try {
    const user = await authorize(MODUL_PPRA, "update");
    jagaTulisPemetaan(req, user);
    const input = simpanPetaObatSchema.parse(await readJsonTerbatas(req, BATAS_BODY_PEMETAAN));
    return tanpaCache(ok(await simpanPetaObat(input, { id: user.id, nama: user.name, ip: clientIp(req) })));
  } catch (err) {
    return fail(err);
  }
}
