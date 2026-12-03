import { NextRequest } from "next/server";
import { authorize } from "@/server/rbac/guard";
import { ok, fail, readJson } from "@/server/lib/http";
import { sesuaiBulkSchema } from "@/server/modules/antrean/antrean.sesuai.schema";
import { pratinjauSesuai, terapkanSesuai } from "@/server/modules/antrean/antrean.sesuai.service";

export const runtime = "nodejs";

/**
 * POST /api/monitoring/antrean-bpjs/sesuaikan-bulk  body { tanggal, mode }
 * mode=pratinjau → hitung rencana (tak menulis). mode=terapkan → ARSIP dulu ke
 * reporthub lalu tulis ulang TANGGAL task tak-wajar di SIMGOS regonline (dapat
 * dipulihkan). Diproteksi proxy (wajib login) + RBAC update.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await authorize("monitoring.antrean-bpjs", "update");
    const body = sesuaiBulkSchema.parse(await readJson(req));
    const data =
      body.mode === "terapkan"
        ? await terapkanSesuai(body.tanggal, user)
        : await pratinjauSesuai(body.tanggal);
    return ok(data);
  } catch (err) {
    return fail(err);
  }
}
