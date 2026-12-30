import { PageHeader } from "@/components/layout/PageHeader";
import { FadeIn } from "@/components/motion/Motion";
import { PengaturanView } from "@/features/komite-keperawatan/pengaturan/PengaturanView";
import {
  AMBANG_BULAN,
  MODUL_KOMKEP_PENGATURAN,
  MODUL_KOMKEP_TENAGA,
} from "@/server/modules/komite-keperawatan/komkep.constants";
import { bacaPenandatangan } from "@/server/modules/komite-keperawatan/komkep.pengaturan";
import { daftarUnit } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { hasModule, requireModule } from "@/server/rbac/guard";

export const metadata = { title: "Pengaturan · Komite Keperawatan · AuditTrail RS BOLTIM" };
export const dynamic = "force-dynamic";

/** Unit penempatan (tanpa nama orang), penandatangan laporan, dan batas "Segera berakhir". */
export default async function PengaturanKomkepPage() {
  const user = await requireModule(MODUL_KOMKEP_PENGATURAN);
  const [unit, penandatangan, bolehUbah, bolehDaftar] = await Promise.all([
    daftarUnit(),
    bacaPenandatangan(),
    hasModule(user, MODUL_KOMKEP_PENGATURAN, "update"),
    hasModule(user, MODUL_KOMKEP_TENAGA),
  ]);
  return (
    <FadeIn className="space-y-5">
      <PageHeader title="Pengaturan" description="Unit penempatan dan penandatangan laporan." />
      <PengaturanView unit={unit} penandatangan={penandatangan} ambangBulan={AMBANG_BULAN} bolehUbah={bolehUbah} tautan={bolehDaftar} />
    </FadeIn>
  );
}
