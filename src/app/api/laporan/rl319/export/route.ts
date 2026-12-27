import { NextRequest } from "next/server";
import { namaBerkasRl319 } from "@/server/modules/rl319/rl319.dokumen";
import { buildRl319Excel } from "@/server/modules/rl319/rl319.excel";
import { buildRl319Pdf } from "@/server/modules/rl319/rl319.pdf";
import { eksporRl319Schema, rl319QuerySchema } from "@/server/modules/rl319/rl319.schema";
import { getRl319 } from "@/server/modules/rl319/rl319.service";
import { authorize } from "@/server/rbac/guard";
import { berkasResponse, fail } from "@/server/lib/http";

export const runtime = "nodejs";

const MIME = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pdf: "application/pdf",
} as const;

/** GET /api/laporan/rl319/export?from&to[&format=xlsx|pdf] — unduh RL 3.19. Data agregat tanpa identitas pasien. */
export async function GET(req: NextRequest) {
  try {
    const user = await authorize("laporan", "view");
    const params = Object.fromEntries(req.nextUrl.searchParams);
    const input = rl319QuerySchema.parse(params);
    const { format } = eksporRl319Schema.parse(params);
    const result = await getRl319(input);
    const meta = { generatedAt: new Date(), by: user.name };
    const buf = format === "pdf" ? await buildRl319Pdf(result, meta) : await buildRl319Excel(result, meta);
    return berkasResponse(new Uint8Array(buf), { mime: MIME[format], nama: namaBerkasRl319(result, format), unduh: true });
  } catch (err) {
    return fail(err);
  }
}
