import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { FadeIn } from "@/components/motion/Motion";
import { Rl38View } from "@/features/laporan-rl38/Rl38View";
import { hasModule, requireModule } from "@/server/rbac/guard";

export const metadata = {
  title: "RL 3.8 — Laboratorium · Pusat Laporan · AuditTrail RS BOLTIM",
};
export const dynamic = "force-dynamic";

/** Laporan butuh `laporan:view` (layout); panel pemetaan butuh `laporan.pemetaan-rl`. */
export default async function Rl38Page() {
  const user = await requireModule("laporan");
  const [lihatPeta, ubahPeta] = await Promise.all([
    hasModule(user, "laporan.pemetaan-rl", "view"),
    hasModule(user, "laporan.pemetaan-rl", "update"),
  ]);

  return (
    <FadeIn className="space-y-5">
      <Link
        href="/laporan"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-fg-muted transition-colors hover:text-fg"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Kembali ke Pusat Laporan
      </Link>
      <PageHeader
        title="RL 3.8 — Laboratorium"
        description="Rekapitulasi kegiatan pelayanan laboratorium (format SIRS 6): jumlah pemeriksaan dan nilai rata-rata hasilnya, dirinci laki-laki dan perempuan."
      />
      <Rl38View bolehLihatPeta={lihatPeta} bolehUbahPeta={lihatPeta && ubahPeta} />
    </FadeIn>
  );
}
