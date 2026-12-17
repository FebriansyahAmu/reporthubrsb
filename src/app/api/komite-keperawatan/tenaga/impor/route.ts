import type { NextRequest } from "next/server";
import { PayloadTooLargeError, ValidationError } from "@/server/lib/errors";
import { fail, ok, tanpaCache } from "@/server/lib/http";
import { IMPOR_MAKS_BYTE, MODUL_KOMKEP_TENAGA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { pratinjauImpor, simpanImpor } from "@/server/modules/komite-keperawatan/komkep.impor.service";
import { aktorKomkep, jagaImpor } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { authorize } from "@/server/rbac/guard";

export const runtime = "nodejs";

const galat = (pesan: string) => new ValidationError({ formErrors: [], fieldErrors: { berkas: [pesan] } });
const TERLALU_BESAR = "Ukuran berkas melebihi 5 MB";

/**
 * POST multipart { berkas, mode: "periksa" | "simpan" } — impor tenaga dari Excel.
 * `periksa` tidak menulis apa pun; `simpan` menambah baris yang lolos (satu transaksi).
 */
export async function POST(req: NextRequest) {
  try {
    const user = await authorize(MODUL_KOMKEP_TENAGA, "create");
    jagaImpor(req, user);
    if (Number(req.headers.get("content-length") ?? 0) > IMPOR_MAKS_BYTE + 16 * 1024) throw new PayloadTooLargeError(TERLALU_BESAR);
    const form = await req.formData().catch(() => {
      throw galat("Unggahan rusak atau terlalu besar");
    });
    const berkas = form.get("berkas");
    const mode = form.get("mode");
    if (!(berkas instanceof File) || berkas.size === 0) throw galat("Pilih berkas Excel (.xlsx)");
    if (berkas.size > IMPOR_MAKS_BYTE) throw new PayloadTooLargeError(TERLALU_BESAR);
    if (mode !== "periksa" && mode !== "simpan") throw new ValidationError({ formErrors: ["Mode impor tidak dikenal"], fieldErrors: {} });

    const isi = Buffer.from(await berkas.arrayBuffer());
    if (mode === "simpan") return tanpaCache(ok(await simpanImpor(isi, aktorKomkep(user, req))));
    return tanpaCache(ok(await pratinjauImpor(isi)));
  } catch (err) {
    return tanpaCache(fail(err));
  }
}
