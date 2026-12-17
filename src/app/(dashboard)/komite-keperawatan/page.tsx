import Link from "next/link";
import { UsersRound } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { FadeIn } from "@/components/motion/Motion";
import { buttonVariants } from "@/components/shadcn/button";
import { BelumAdaData } from "@/features/komite-keperawatan/BelumAdaData";
import { PATH_TENAGA } from "@/features/komite-keperawatan/daftar/saring";
import { RingkasanView } from "@/features/komite-keperawatan/RingkasanView";
import { tanggalPanjang } from "@/features/komite-keperawatan/tampilan";
import { cn } from "@/lib/cn";
import { MODUL_KOMKEP, MODUL_KOMKEP_TENAGA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { ringkasanKomkep } from "@/server/modules/komite-keperawatan/komkep.service";
import { hasModule, requireModule } from "@/server/rbac/guard";

export const metadata = { title: "Komite Keperawatan · AuditTrail RS BOLTIM" };
export const dynamic = "force-dynamic";

/** Rekap kredensialing perawat & bidan. Hanya angka: nama & NIP butuh `komite-keperawatan.tenaga`. */
export default async function KomiteKeperawatanPage() {
  const user = await requireModule(MODUL_KOMKEP);
  const [r, bolehDaftar, bolehImpor] = await Promise.all([
    ringkasanKomkep(),
    hasModule(user, MODUL_KOMKEP_TENAGA),
    hasModule(user, MODUL_KOMKEP_TENAGA, "create"),
  ]);

  return (
    <FadeIn className="space-y-5">
      <PageHeader
        title="Komite Keperawatan"
        description={`Kredensialing perawat dan bidan per ${tanggalPanjang(r.hariIni)}.`}
        action={
          bolehDaftar && r.total > 0 ? (
            <Link
              href={PATH_TENAGA}
              data-slot="button"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "pointer-coarse:h-11")}
            >
              <UsersRound data-icon="inline-start" aria-hidden />
              Daftar tenaga
            </Link>
          ) : undefined
        }
      />
      {r.total > 0 ? <RingkasanView r={r} tautan={bolehDaftar} /> : <BelumAdaData bolehImpor={bolehImpor} />}
    </FadeIn>
  );
}
