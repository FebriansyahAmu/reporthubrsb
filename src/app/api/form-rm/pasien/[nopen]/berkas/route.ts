import type { NextRequest } from "next/server";
import { BATAS_BERKAS, metaBerkasSchema } from "@/features/form-rm/berkas/berkas";
import { tanggalHariIniWita } from "@/lib/format";
import { PayloadTooLargeError, ValidationError } from "@/server/lib/errors";
import { fail, ok, tanpaCache } from "@/server/lib/http";
import { aktorBerkas, MODUL_LIHAT_BERKAS } from "@/server/modules/form-rm/berkas.jaga";
import { unggahBerkasPenunjang } from "@/server/modules/form-rm/berkas.service";
import { jagaTulis } from "@/server/modules/form-rm/isian.jaga";
import { nopenSchema } from "@/server/modules/form-rm/isian.schema";
import { authorizeAny } from "@/server/rbac/guard";

export const runtime = "nodejs";

const galat = (pesan: string) => new ValidationError({ formErrors: [], fieldErrors: { berkas: [pesan] } });
const teks = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : "";
};

/**
 * POST multipart — unggah SATU berkas penunjang: `berkas`, `miniatur` (opsional),
 * `judul`, `jenis`, `tanggal`, `keterangan`. Jenis file ditentukan dari isinya (PDF/JPG/PNG).
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ nopen: string }> }) {
  try {
    const user = await authorizeAny(MODUL_LIHAT_BERKAS, "create");
    jagaTulis(req, user);
    const nopen = nopenSchema.parse((await params).nopen);
    const maks = BATAS_BERKAS.ukuran + BATAS_BERKAS.miniatur + 64 * 1024;
    if (Number(req.headers.get("content-length") ?? 0) > maks) throw new PayloadTooLargeError("Ukuran berkas melebihi 10 MB");
    const form = await req.formData().catch(() => {
      throw galat("Unggahan rusak atau terlalu besar");
    });
    const berkas = form.get("berkas");
    const miniatur = form.get("miniatur");
    if (!(berkas instanceof File)) throw galat("Pilih berkas untuk diunggah");
    const meta = metaBerkasSchema(tanggalHariIniWita()).parse({
      judul: teks(form, "judul"),
      jenis: teks(form, "jenis"),
      tanggal: teks(form, "tanggal"),
      keterangan: teks(form, "keterangan"),
    });
    const hasil = await unggahBerkasPenunjang(
      nopen,
      {
        nama: berkas.name,
        isi: new Uint8Array(await berkas.arrayBuffer()),
        miniatur: miniatur instanceof File && miniatur.size > 0 ? new Uint8Array(await miniatur.arrayBuffer()) : null,
      },
      meta,
      await aktorBerkas(user, req),
    );
    return tanpaCache(ok(hasil));
  } catch (err) {
    return tanpaCache(fail(err));
  }
}
