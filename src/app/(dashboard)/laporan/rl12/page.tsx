import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { FadeIn } from "@/components/motion/Motion";
import { IndikatorView } from "@/features/laporan-indikator/IndikatorView";
import { hasModule, requireModule } from "@/server/rbac/guard";

export const metadata = {
  title: "RL 1.2 — Indikator Pelayanan · Pusat Laporan · AuditTrail RS BOLTIM",
};
export const dynamic = "force-dynamic";

/** Laporan butuh `laporan:view` (layout); panel tempat tidur butuh `laporan.pemetaan-rl`. */
export default async function Rl12Page() {
  const user = await requireModule("laporan");
  const [lihatTt, ubahTt] = await Promise.all([
    hasModule(user, "laporan.pemetaan-rl", "view"),
    hasModule(user, "laporan.pemetaan-rl", "update"),
  ]);

  return (
    <FadeIn className="space-y-5">
      <Link
        href="/laporan"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-fg-muted transition-colors hover:text-fg pointer-coarse:min-h-11"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Kembali ke Pusat Laporan
      </Link>
      <PageHeader title="RL 1.2 — Indikator Pelayanan" description="Indikator pelayanan rumah sakit tiga tahun terakhir (BOR, LOS, BTO, TOI, NDR, GDR) dan rata-rata kunjungan per hari. Dihitung ulang dari kunjungan SIMGOS, tidak memakai SP LaporanRL12." />
      <IndikatorView jenis="rl12" bolehLihatTt={lihatTt} bolehUbahTt={lihatTt && ubahTt} />
    </FadeIn>
  );
}
