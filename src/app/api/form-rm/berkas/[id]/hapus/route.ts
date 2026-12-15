import type { NextRequest } from "next/server";
import { z } from "zod";
import { BATAS_BERKAS } from "@/features/form-rm/berkas/berkas";
import { fail, ok, readJsonTerbatas, tanpaCache } from "@/server/lib/http";
import { aktorBerkas, MODUL_LIHAT_BERKAS } from "@/server/modules/form-rm/berkas.jaga";
import { hapusBerkasPenunjang } from "@/server/modules/form-rm/berkas.service";
import { BATAS_BODY, idDariParam, jagaTulis } from "@/server/modules/form-rm/isian.jaga";
import { authorizeAny } from "@/server/rbac/guard";

export const runtime = "nodejs";

const hapusSchema = z.strictObject({
  alasan: z.string().trim().min(BATAS_BERKAS.alasanMin, "Alasan minimal 5 karakter").max(BATAS_BERKAS.alasanMaks),
});

/** POST `{ alasan }` — tandai terhapus: pengunggahnya sendiri, atau pengelola rekam medis. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await authorizeAny(MODUL_LIHAT_BERKAS, "view");
    jagaTulis(req, user);
    const id = idDariParam((await params).id);
    const { alasan } = hapusSchema.parse(await readJsonTerbatas(req, BATAS_BODY.kecil));
    return tanpaCache(ok(await hapusBerkasPenunjang(id, alasan, await aktorBerkas(user, req))));
  } catch (err) {
    return tanpaCache(fail(err));
  }
}
