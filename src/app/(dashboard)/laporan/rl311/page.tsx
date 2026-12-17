import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { FadeIn } from "@/components/motion/Motion";
import { Rl311View } from "@/features/laporan-rl311/Rl311View";
import { hasModule, requireModule } from "@/server/rbac/guard";

export const metadata = {
  title: "RL 3.11 — Gigi dan Mulut · Pusat Laporan · AuditTrail RS BOLTIM",
};
export const dynamic = "force-dynamic";

/** Laporan butuh `laporan:view` (layout); panel pemetaan butuh `laporan.pemetaan-rl`. */
export default async function Rl311Page() {
  const user = await requireModule("laporan");
  const [lihatPeta, ubahPeta] = await Promise.all([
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
      <PageHeader
        title="RL 3.11 — Gigi dan Mulut"
        description="Rekapitulasi kegiatan pelayanan Poliklinik Gigi dan Mulut (format SIRS 6), dilaporkan tahunan. Buka baris untuk melihat asal angka dan sebarannya per bulan."
      />
      <Rl311View bolehLihatPeta={lihatPeta} bolehUbahPeta={lihatPeta && ubahPeta} />
    </FadeIn>
  );
}
