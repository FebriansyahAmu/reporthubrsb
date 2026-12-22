import { authorizeAny } from "@/server/rbac/guard";
import { fail, ok, tanpaCache } from "@/server/lib/http";
import { MODUL_AKSES_FORM_RM } from "@/features/form-rm/kategori";
import { daftarDokterEdukator } from "@/server/modules/form-rm/dokter.service";

export const runtime = "nodejs";

/**
 * GET — daftar dokter (aktif & pengguna SIMGOS aktif) untuk pilihan edukator
 * kategori Dokter di RM.21 dan nama penanda tangan RM.04. Hanya ID + nama bergelar + penanda akun login;
 * untuk siapa pun yang boleh membuka Form RM. Tidak di-cache (penanda "saya"
 * milik sesi).
 */
export async function GET() {
  try {
    const user = await authorizeAny(MODUL_AKSES_FORM_RM, "view");
    return tanpaCache(ok(await daftarDokterEdukator(user.id)));
  } catch (err) {
    return tanpaCache(fail(err));
  }
}
