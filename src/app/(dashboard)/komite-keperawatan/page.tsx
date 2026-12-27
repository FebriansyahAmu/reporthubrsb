import Link from "next/link";
import { UsersRound } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { FadeIn } from "@/components/motion/Motion";
import { buttonVariants } from "@/components/shadcn/button";
import { BelumAdaData } from "@/features/komite-keperawatan/BelumAdaData";
import { DasborView } from "@/features/komite-keperawatan/dasbor/DasborView";
import { KartuProker } from "@/features/komite-keperawatan/dasbor/KartuProker";
import { KartuRapat } from "@/features/komite-keperawatan/dasbor/KartuRapat";
import { SaringDasbor } from "@/features/komite-keperawatan/dasbor/SaringDasbor";
import { PATH_TENAGA } from "@/features/komite-keperawatan/daftar/saring";
import { tanggalPanjang } from "@/features/komite-keperawatan/tampilan";
import { cn } from "@/lib/cn";
import { MODUL_KOMKEP, MODUL_KOMKEP_KEGIATAN, MODUL_KOMKEP_TENAGA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { aksesDisiplin } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { ringkasProker } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { ringkasRapat } from "@/server/modules/komite-keperawatan/komkep.rapat.service";
import { dasborKomkep } from "@/server/modules/komite-keperawatan/komkep.service";
import { hasModule, requireModule } from "@/server/rbac/guard";

export const metadata = { title: "Komite Keperawatan · AuditTrail RS BOLTIM" };
export const dynamic = "force-dynamic";

type Cari = Promise<Record<string, string | string[] | undefined>>;

/**
 * Dashboard kredensialing (PRD §8.1). Angka saja; nama di "Paling dekat berakhir"
 * hanya untuk pemegang `komite-keperawatan.tenaga`, dan kartu program kerja serta rapat untuk
 * pemegang `komite-keperawatan.kegiatan`. Saringan profesi & unit di alamat.
 */
export default async function KomiteKeperawatanPage({ searchParams }: { searchParams: Cari }) {
  const user = await requireModule(MODUL_KOMKEP);
  const sp = await searchParams;
  const [bolehDaftar, bolehImpor, bolehKegiatan] = await Promise.all([
    hasModule(user, MODUL_KOMKEP_TENAGA),
    hasModule(user, MODUL_KOMKEP_TENAGA, "create"),
    hasModule(user, MODUL_KOMKEP_KEGIATAN),
  ]);
  const [d, kegiatan] = await Promise.all([
    dasborKomkep({ get: (k) => (typeof sp[k] === "string" ? sp[k] : null) }, { sertakanNama: bolehDaftar }),
    bolehKegiatan ? aksesDisiplin(user).then((disiplin) => Promise.all([ringkasProker(disiplin), ringkasRapat(disiplin)])) : null,
  ]);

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
      {kegiatan && (
        <>
          <KartuProker r={kegiatan[0]} />
          <KartuRapat r={kegiatan[1]} />
        </>
      )}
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
