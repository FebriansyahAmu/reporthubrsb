import { PageHeader } from "@/components/layout/PageHeader";
import { FadeIn } from "@/components/motion/Motion";
import { PelatihanView, TambahPelatihan } from "@/features/komite-keperawatan/pelatihan/PelatihanView";
import { MODUL_KOMKEP_PELATIHAN } from "@/server/modules/komite-keperawatan/komkep.constants";
import { bolehPelatihan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { kebutuhanPelatihan } from "@/server/modules/komite-keperawatan/komkep.pelatihan.service";
import { requireModule } from "@/server/rbac/guard";

export const metadata = { title: "Kebutuhan Pelatihan · Komite Keperawatan · AuditTrail RS BOLTIM" };
export const dynamic = "force-dynamic";

/** Pelatihan yang dibutuhkan, prioritasnya, dan siapa yang belum dilatih. Tab dan saringan dibaca layarnya dari alamat. */
export default async function PelatihanPage() {
  const user = await requireModule(MODUL_KOMKEP_PELATIHAN);
  const [data, boleh] = await Promise.all([kebutuhanPelatihan(), bolehPelatihan(user)]);
  return (
    <FadeIn className="tema-netral space-y-5">
      <PageHeader
        title="Kebutuhan Pelatihan"
        description="Pelatihan yang dibutuhkan perawat dan bidan, prioritasnya, dan siapa yang belum dilatih."
        action={boleh.buat && data.pelatihan.length > 0 && <TambahPelatihan lain={data.pelatihan.map((p) => p.nama)} />}
      />
      <PelatihanView data={data} boleh={boleh} />
    </FadeIn>
  );
}
