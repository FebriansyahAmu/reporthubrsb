import { berkasResponse, fail } from "@/server/lib/http";
import { MODUL_KOMKEP_TENAGA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { bacaUnitAktif } from "@/server/modules/komite-keperawatan/komkep.dal";
import { templateImpor } from "@/server/modules/komite-keperawatan/komkep.excel";
import { authorize } from "@/server/rbac/guard";

export const runtime = "nodejs";

/** GET — template Excel impor tenaga, berisi daftar pilihan yang diterima. */
export async function GET() {
  try {
    await authorize(MODUL_KOMKEP_TENAGA, "create");
    const isi = await templateImpor((await bacaUnitAktif()).map((u) => u.nama));
    return berkasResponse(isi, {
      mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      nama: "Template Impor Tenaga Keperawatan.xlsx",
      unduh: true,
    });
  } catch (err) {
    return fail(err);
  }
}
