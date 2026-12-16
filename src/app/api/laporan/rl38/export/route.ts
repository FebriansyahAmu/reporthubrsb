import { NextRequest } from "next/server";
import { eksporRl38Schema, rl38QuerySchema } from "@/server/modules/rl38/rl38.schema";
import { getRl38 } from "@/server/modules/rl38/rl38.service";
import { namaBerkasRl38 } from "@/server/modules/rl38/rl38.dokumen";
import { buildRl38Excel } from "@/server/modules/rl38/rl38.excel";
import { buildRl38Pdf } from "@/server/modules/rl38/rl38.pdf";
import { authorize } from "@/server/rbac/guard";
import { berkasResponse, fail } from "@/server/lib/http";

export const runtime = "nodejs";

const MIME = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pdf: "application/pdf",
} as const;

/**
 * GET /api/laporan/rl38/export?from&to[&format=xlsx|pdf][&baris=terisi|semua][&hitungJenis=komponen|gabung]
 * Unduh RL 3.8: Excel (formulir SIRS 6 + per tindakan; bawaannya tanpa baris
 * bernilai 0) atau PDF (formulir lengkap). Data agregat (tanpa identitas pasien); izin sama dengan RL 3.2 & 3.5.
 */
export async function GET(req: NextRequest) {
  try {
    const user = await authorize("laporan", "view");
    const params = Object.fromEntries(req.nextUrl.searchParams);
    const input = rl38QuerySchema.parse(params);
    const { format, baris, hitungJenis } = eksporRl38Schema.parse(params);
    const result = await getRl38(input);
    const meta = { generatedAt: new Date(), by: user.name, gabung: hitungJenis === "gabung" };
    const buf = format === "pdf" ? await buildRl38Pdf(result, meta) : await buildRl38Excel(result, { ...meta, hanyaTerisi: baris === "terisi" });
    return berkasResponse(new Uint8Array(buf), { mime: MIME[format], nama: namaBerkasRl38(result, format), unduh: true });
  } catch (err) {
    return fail(err);
  }
}
