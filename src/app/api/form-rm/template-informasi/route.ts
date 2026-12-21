import { NextRequest } from "next/server";
import { z } from "zod";
import { authorizeAny } from "@/server/rbac/guard";
import { fail, ok, tanpaCache } from "@/server/lib/http";
import { MODUL_AKSES_FORM_RM } from "@/features/form-rm/kategori";
import { FORM_TEMPLATE } from "@/features/form-rm/persetujuan/template";
import { daftarTemplateInformasi } from "@/server/modules/form-rm/template-informasi.service";

export const runtime = "nodejs";

const querySchema = z.object({ form: z.enum(FORM_TEMPLATE) });

/**
 * GET ?form=RM.22 — template "Jenis & isi informasi" aktif (isi baku per
 * tindakan, tanpa data pasien). Untuk siapa pun yang boleh membuka Form RM.
 */
export async function GET(req: NextRequest) {
  try {
    await authorizeAny(MODUL_AKSES_FORM_RM, "view");
    const { form } = querySchema.parse(Object.fromEntries(req.nextUrl.searchParams));
    return tanpaCache(ok(await daftarTemplateInformasi(form)));
  } catch (err) {
    return tanpaCache(fail(err));
  }
}
