import Link from "next/link";
import { UsersRound } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { FadeIn } from "@/components/motion/Motion";
import { buttonVariants } from "@/components/shadcn/button";
import { BelumAdaData } from "@/features/komite-keperawatan/BelumAdaData";
import { DasborView } from "@/features/komite-keperawatan/dasbor/DasborView";
import { SaringDasbor } from "@/features/komite-keperawatan/dasbor/SaringDasbor";
import { PATH_TENAGA } from "@/features/komite-keperawatan/daftar/saring";
import { tanggalPanjang } from "@/features/komite-keperawatan/tampilan";
import { cn } from "@/lib/cn";
import { MODUL_KOMKEP, MODUL_KOMKEP_TENAGA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { dasborKomkep } from "@/server/modules/komite-keperawatan/komkep.service";
import { hasModule, requireModule } from "@/server/rbac/guard";

export const metadata = { title: "Komite Keperawatan · AuditTrail RS BOLTIM" };
export const dynamic = "force-dynamic";

type Cari = Promise<Record<string, string | string[] | undefined>>;

/**
 * Dashboard kredensialing (PRD §8.1). Angka saja; nama di "Paling dekat berakhir"
 * hanya untuk pemegang `komite-keperawatan.tenaga`. Saringan profesi & unit di alamat.
 */
export default async function KomiteKeperawatanPage({ searchParams }: { searchParams: Cari }) {
  const user = await requireModule(MODUL_KOMKEP);
  const sp = await searchParams;
  const [bolehDaftar, bolehImpor] = await Promise.all([hasModule(user, MODUL_KOMKEP_TENAGA), hasModule(user, MODUL_KOMKEP_TENAGA, "create")]);
  const d = await dasborKomkep({ get: (k) => (typeof sp[k] === "string" ? sp[k] : null) }, { sertakanNama: bolehDaftar });

  return (
    <FadeIn className="space-y-5">
      <PageHeader
        title="Komite Keperawatan"
        description={`Kredensialing perawat dan bidan per ${tanggalPanjang(d.hariIni)}.`}
        action={
          bolehDaftar && d.totalSemua > 0 ? (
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
      {d.totalSemua > 0 ? (
        <>
          <SaringDasbor saring={d.saring} opsiUnit={d.opsiUnit} />
          <DasborView d={d} tautan={bolehDaftar} />
        </>
      ) : (
        <BelumAdaData bolehImpor={bolehImpor} />
      )}
    </FadeIn>
  );
}
