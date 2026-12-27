import type { NextRequest } from "next/server";
import { BATAS_BERKAS } from "@/features/form-rm/berkas/berkas";
import { PayloadTooLargeError } from "@/server/lib/errors";
import { fail, ok, tanpaCache } from "@/server/lib/http";
import { MODUL_KOMKEP_KEGIATAN } from "@/server/modules/komite-keperawatan/komkep.constants";
import { unggahDokumen } from "@/server/modules/komite-keperawatan/komkep.dokumen.service";
import { aktorKegiatan, jagaUnggah } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaDokumenBaru } from "@/server/modules/komite-keperawatan/komkep.proker.schema";
import { salahIsi } from "@/server/modules/komite-keperawatan/komkep.transaksi";
import { authorize } from "@/server/rbac/guard";

export const runtime = "nodejs";

/** POST multipart { berkas, jenis, judul, … } — unggah satu dokumen. Jenis file ditentukan dari isinya (PDF/JPG/PNG). */
export async function POST(req: NextRequest) {
  try {
    const user = await authorize(MODUL_KOMKEP_KEGIATAN, "create");
    jagaUnggah(req, user);
    if (Number(req.headers.get("content-length") ?? 0) > BATAS_BERKAS.ukuran + 32 * 1024) {
      throw new PayloadTooLargeError("Ukuran berkas melebihi 10 MB");
    }
    const form = await req.formData().catch(() => {
      throw salahIsi("berkas", "Unggahan rusak atau terlalu besar");
    });
    const { berkas, ...isian } = Object.fromEntries(form);
    const d = skemaDokumenBaru.parse(isian);
    if (!(berkas instanceof File)) throw salahIsi("berkas", "Pilih berkas untuk diunggah");
    const isi = new Uint8Array(await berkas.arrayBuffer());
    return tanpaCache(ok(await unggahDokumen(d, { nama: berkas.name, isi }, await aktorKegiatan(user, req))));
  } catch (err) {
    return tanpaCache(fail(err));
  }
}
