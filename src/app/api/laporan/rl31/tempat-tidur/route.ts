import { NextRequest } from "next/server";
import { bulanTtSchema, simpanTempatTidurSchema } from "@/server/modules/indikator-ranap/indikator.schema";
import { daftarTempatTidur, simpanTempatTidur } from "@/server/modules/indikator-ranap/indikator.tempat-tidur";
import { BATAS_BODY_PEMETAAN, jagaTulisPemetaan } from "@/server/modules/rl32/rl32.jaga";
import { authorize } from "@/server/rbac/guard";
import { ok, fail, readJsonTerbatas, tanpaCache } from "@/server/lib/http";
import { clientIp } from "@/server/lib/request";

export const runtime = "nodejs";

/** GET /api/laporan/rl31/tempat-tidur?bulan=YYYY-MM — jumlah tempat tidur per ruang rawat inap yang berlaku pada bulan itu. */
export async function GET(req: NextRequest) {
  try {
    await authorize("laporan.pemetaan-rl", "view");
    const { bulan } = bulanTtSchema.parse(Object.fromEntries(req.nextUrl.searchParams));
    return tanpaCache(ok(await daftarTempatTidur(bulan)));
  } catch (err) {
    return fail(err);
  }
}

/**
 * PUT /api/laporan/rl31/tempat-tidur { mulai: "YYYY-MM", keterangan?, perubahan: [{ ruanganId, jumlah }] }
 * Berlaku mulai tanggal 1 bulan `mulai`; `jumlah` null = kembali ikut SIMGOS. Tercatat di audit.
 */
export async function PUT(req: NextRequest) {
  try {
    const user = await authorize("laporan.pemetaan-rl", "update");
    jagaTulisPemetaan(req, user);
    const input = simpanTempatTidurSchema.parse(await readJsonTerbatas(req, BATAS_BODY_PEMETAAN));
    return tanpaCache(ok(await simpanTempatTidur(input, { id: user.id, nama: user.name, ip: clientIp(req) })));
  } catch (err) {
    return fail(err);
  }
}
