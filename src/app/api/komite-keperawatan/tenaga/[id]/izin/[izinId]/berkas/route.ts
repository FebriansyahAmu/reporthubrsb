import type { NextRequest } from "next/server";
import { BATAS_BERKAS } from "@/features/form-rm/berkas/berkas";
import { PayloadTooLargeError, ValidationError } from "@/server/lib/errors";
import { fail, ok, tanpaCache } from "@/server/lib/http";
import { unggahBerkasSip } from "@/server/modules/komite-keperawatan/komkep.berkas.service";
import { MODUL_KOMKEP_TENAGA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { aktorKomkep, jagaUnggah } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { authorize } from "@/server/rbac/guard";

export const runtime = "nodejs";

const galat = (pesan: string) => new ValidationError({ formErrors: [], fieldErrors: { berkas: [pesan] } });

/** POST multipart { berkas } — unggah atau ganti scan SIP. Jenis file ditentukan dari isinya (PDF/JPG/PNG). */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string; izinId: string }> }) {
  try {
    const user = await authorize(MODUL_KOMKEP_TENAGA, "update");
    jagaUnggah(req, user);
    const { id, izinId } = await params;
    if (Number(req.headers.get("content-length") ?? 0) > BATAS_BERKAS.ukuran + 16 * 1024) {
      throw new PayloadTooLargeError("Ukuran berkas melebihi 10 MB");
    }
    const form = await req.formData().catch(() => {
      throw galat("Unggahan rusak atau terlalu besar");
    });
    const berkas = form.get("berkas");
    if (!(berkas instanceof File)) throw galat("Pilih berkas untuk diunggah");
    const isi = new Uint8Array(await berkas.arrayBuffer());
    return tanpaCache(ok(await unggahBerkasSip(id, izinId, { nama: berkas.name, isi }, aktorKomkep(user, req))));
  } catch (err) {
    return tanpaCache(fail(err));
  }
}
