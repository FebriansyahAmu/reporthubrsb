import { NextRequest } from "next/server";
import { eksporRl311Schema, rl311QuerySchema } from "@/server/modules/rl311/rl311.schema";
import { getRl311 } from "@/server/modules/rl311/rl311.service";
import { namaBerkasRl311 } from "@/server/modules/rl311/rl311.dokumen";
import { buildRl311Excel } from "@/server/modules/rl311/rl311.excel";
import { buildRl311Pdf } from "@/server/modules/rl311/rl311.pdf";
import { authorize } from "@/server/rbac/guard";
import { berkasResponse, fail } from "@/server/lib/http";

export const runtime = "nodejs";

const MIME = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pdf: "application/pdf",
} as const;

/**
 * GET /api/laporan/rl311/export?from&to[&format=xlsx|pdf][&baris=terisi|semua]
 * Unduh RL 3.11: Excel (formulir SIRS 6, per sumber, per bulan; bawaannya tanpa
 * baris bernilai 0) atau PDF (formulir lengkap). Data agregat tanpa identitas pasien.
 */
export async function GET(req: NextRequest) {
  try {
    const user = await authorize("laporan", "view");
    const params = Object.fromEntries(req.nextUrl.searchParams);
    const input = rl311QuerySchema.parse(params);
    const { format, baris } = eksporRl311Schema.parse(params);
    const result = await getRl311(input);
    const meta = { generatedAt: new Date(), by: user.name };
    const buf = format === "pdf" ? await buildRl311Pdf(result, meta) : await buildRl311Excel(result, { ...meta, hanyaTerisi: baris === "terisi" });
    return berkasResponse(new Uint8Array(buf), { mime: MIME[format], nama: namaBerkasRl311(result, format), unduh: true });
  } catch (err) {
    return fail(err);
  }
}
