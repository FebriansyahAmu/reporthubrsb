import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { FadeIn } from "@/components/motion/Motion";
import { PpraView } from "@/features/laporan-ppra/PpraView";
import { MODUL_PPRA } from "@/server/modules/ppra/ppra.constants";
import { hasModule, requireModule } from "@/server/rbac/guard";

export const metadata = {
  title: "Penggunaan Antibiotik (PPRA) · Pusat Laporan · AuditTrail RS BOLTIM",
};
export const dynamic = "force-dynamic";

/** Memuat nama pasien dan diagnosanya: butuh `laporan.ppra` selain `laporan` (layout). */
export default async function PpraPage() {
  const user = await requireModule(MODUL_PPRA);
  const [bolehUnduh, bolehAtur] = await Promise.all([hasModule(user, MODUL_PPRA, "print"), hasModule(user, MODUL_PPRA, "update")]);

  return (
    <FadeIn className="tema-netral space-y-5">
      <Link
        href="/laporan"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-fg-muted transition-colors hover:text-fg pointer-coarse:min-h-11"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Kembali ke Pusat Laporan
      </Link>
      <PageHeader title="Penggunaan Antibiotik (PPRA)" description="Setiap antibiotik yang diresepkan dokter, lengkap dengan pasien, diagnosa, tindakan, dan lama rawatnya." />
      <PpraView bolehUnduh={bolehUnduh} bolehAtur={bolehAtur} />
    </FadeIn>
  );
}
