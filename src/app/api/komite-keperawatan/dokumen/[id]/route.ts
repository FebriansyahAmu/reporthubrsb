import type { NextRequest } from "next/server";
import { berkasResponse, fail, tanpaCache } from "@/server/lib/http";
import { MODUL_KOMKEP_KEGIATAN } from "@/server/modules/komite-keperawatan/komkep.constants";
import { bacaDokumen, ubahDokumen } from "@/server/modules/komite-keperawatan/komkep.dokumen.service";
import { aktorKegiatan, ruteKegiatan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaDokumenUbah } from "@/server/modules/komite-keperawatan/komkep.proker.schema";
import { authorize } from "@/server/rbac/guard";

export const runtime = "nodejs";

/** GET — isi berkas: bawaan tampil di browser, `?mode=unduh` mengunduh. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await authorize(MODUL_KOMKEP_KEGIATAN);
    const unduh = req.nextUrl.searchParams.get("mode") === "unduh";
    const f = await bacaDokumen((await params).id, unduh, await aktorKegiatan(user, req));
    return berkasResponse(f.isi, { mime: f.mime, nama: f.nama, unduh });
  } catch (err) {
    return tanpaCache(fail(err));
  }
}

/** PATCH — ubah keterangan dokumen (bukan berkasnya). */
export const PATCH = ruteKegiatan<{ id: string }>("update", (isi, aktor, { id }) => ubahDokumen(id, skemaDokumenUbah.parse(isi), aktor));
