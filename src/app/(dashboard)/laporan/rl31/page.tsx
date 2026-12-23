import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { FadeIn } from "@/components/motion/Motion";
import { IndikatorView } from "@/features/laporan-indikator/IndikatorView";
import { hasModule, requireModule } from "@/server/rbac/guard";

export const metadata = {
  title: "RL 3.1 — Indikator Pelayanan Rawat Inap · Pusat Laporan · AuditTrail RS BOLTIM",
};
export const dynamic = "force-dynamic";

/** Laporan butuh `laporan:view` (layout); panel tempat tidur butuh `laporan.pemetaan-rl`. */
export default async function Rl31Page() {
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
      <PageHeader title="RL 3.1 — Indikator Pelayanan Rawat Inap" description="Indikator pelayanan per kelompok ruang (format SIRS 6), dilaporkan bulanan. Dihitung ulang dari kunjungan SIMGOS, dengan jumlah tempat tidur yang bisa ditetapkan per ruang." />
      <IndikatorView jenis="rl31" bolehLihatTt={lihatTt} bolehUbahTt={lihatTt && ubahTt} />
    </FadeIn>
  );
}
