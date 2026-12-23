import "server-only";
import { NextRequest } from "next/server";
import { authorize } from "@/server/rbac/guard";
import { berkasResponse, fail, ok, tanpaCache } from "@/server/lib/http";
import type { JenisLaporan } from "./indikator.constants";
import { namaBerkasIndikator } from "./indikator.dokumen";
import { buildIndikatorExcel } from "./indikator.excel";
import { buildIndikatorPdf } from "./indikator.pdf";
import { eksporIndikatorSchema, indikatorQuerySchema } from "./indikator.schema";
import { getIndikator } from "./indikator.service";

/** Penangan bersama route RL 1.2 dan RL 3.1: beda keduanya hanya jenis laporannya. */

const MIME = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pdf: "application/pdf",
} as const;

export const lihatIndikator = (jenis: JenisLaporan) => async (req: NextRequest) => {
  try {
    await authorize("laporan", "view");
    const q = indikatorQuerySchema.parse(Object.fromEntries(req.nextUrl.searchParams));
    return tanpaCache(ok(await getIndikator(jenis, q)));
  } catch (err) {
    return fail(err);
  }
};

export const unduhIndikator = (jenis: JenisLaporan) => async (req: NextRequest) => {
  try {
    const user = await authorize("laporan", "view");
    const params = Object.fromEntries(req.nextUrl.searchParams);
    const q = indikatorQuerySchema.parse(params);
    const { format } = eksporIndikatorSchema.parse(params);
    const result = await getIndikator(jenis, q);
    const meta = { generatedAt: new Date(), by: user.name };
    const buf = format === "pdf" ? await buildIndikatorPdf(result, meta) : await buildIndikatorExcel(result, meta);
    return berkasResponse(new Uint8Array(buf), { mime: MIME[format], nama: namaBerkasIndikator(result, format), unduh: true });
  } catch (err) {
    return fail(err);
  }
};
