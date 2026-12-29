import Link from "next/link";
import { Trash2 } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { FadeIn } from "@/components/motion/Motion";
import { buttonVariants } from "@/components/shadcn/button";
import { BelumAdaData } from "@/features/komite-keperawatan/BelumAdaData";
import { DaftarTenagaView } from "@/features/komite-keperawatan/daftar/DaftarTenagaView";
import { PATH_TERHAPUS } from "@/features/komite-keperawatan/daftar/saring";
import { ImporDialog } from "@/features/komite-keperawatan/ImporDialog";
import { tanggalPanjang } from "@/features/komite-keperawatan/tampilan";
import { TambahTenaga } from "@/features/komite-keperawatan/TenagaDialog";
import { cn } from "@/lib/cn";
import { MODUL_KOMKEP_TENAGA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { bolehDisiplin } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { daftarTenaga, jumlahTerhapus } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { hasModule, requireModule } from "@/server/rbac/guard";

export const metadata = { title: "Daftar Tenaga · Komite Keperawatan · AuditTrail RS BOLTIM" };
export const dynamic = "force-dynamic";

/** Daftar perawat & bidan: cari, saring menurut status kredensialing, dan buka detailnya. */
export default async function DaftarTenagaPage() {
  const user = await requireModule(MODUL_KOMKEP_TENAGA);
  const [data, bolehTambah, bolehHapus] = await Promise.all([
    bolehDisiplin(user).then((b) => daftarTenaga(b.lihat)),
    hasModule(user, MODUL_KOMKEP_TENAGA, "create"),
    hasModule(user, MODUL_KOMKEP_TENAGA, "delete"),
  ]);
  const terhapus = bolehHapus ? await jumlahTerhapus() : 0;
  const ada = data.baris.length > 0;

  return (
    <FadeIn className="tema-netral space-y-5">
      <PageHeader
        title="Daftar Tenaga"
        description={`Perawat dan bidan, dengan status SIP per ${tanggalPanjang(data.hariIni)}.`}
        action={
          bolehTambah && ada ? (
            <div className="flex flex-wrap gap-2">
              <ImporDialog />
              <TambahTenaga unit={data.unit} hariIni={data.hariIni} />
            </div>
          ) : undefined
        }
      />
      {ada ? (
        <DaftarTenagaView data={data} />
      ) : (
        <BelumAdaData
          bolehImpor={bolehTambah}
          tambah={<TambahTenaga unit={data.unit} hariIni={data.hariIni} utama={false} />}
        />
      )}
      {terhapus > 0 && (
        <Link
          href={PATH_TERHAPUS}
          prefetch={false}
          data-slot="button"
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-2 text-muted-foreground pointer-coarse:h-11")}
        >
          <Trash2 data-icon="inline-start" aria-hidden />
          Data terhapus ({terhapus})
        </Link>
      )}
    </FadeIn>
  );
}
