import { ArchiveRestore } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { FadeIn } from "@/components/motion/Motion";
import { Card } from "@/components/shadcn/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/shadcn/empty";
import { KembaliKeDaftar } from "@/features/komite-keperawatan/detail/KembaliKeDaftar";
import { PulihkanTombol } from "@/features/komite-keperawatan/PulihkanTombol";
import { waktuWita } from "@/features/komite-keperawatan/tampilan";
import { MODUL_KOMKEP_TENAGA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { daftarTerhapus } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { requireModule } from "@/server/rbac/guard";

export const metadata = { title: "Data Terhapus · Komite Keperawatan · AuditTrail RS BOLTIM" };
export const dynamic = "force-dynamic";

/** Orang yang datanya dihapus: siapa yang menghapus, alasannya, dan tombol memulihkan. */
export default async function DataTerhapusPage() {
  await requireModule(MODUL_KOMKEP_TENAGA, "delete");
  const orang = await daftarTerhapus();

  return (
    <FadeIn className="space-y-3">
      <KembaliKeDaftar />
      <PageHeader title="Data terhapus" description="STR, SIP, dan riwayatnya ikut kembali saat dipulihkan." />
      {orang.length === 0 ? (
        <Card>
          <Empty className="py-14">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ArchiveRestore aria-hidden />
              </EmptyMedia>
              <EmptyTitle>Tidak ada data yang dihapus</EmptyTitle>
              <EmptyDescription>Orang yang dihapus dari daftar tenaga muncul di sini dan bisa dipulihkan.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </Card>
      ) : (
        <Card className="gap-0 py-0">
          <ul className="divide-y">
            {orang.map((o) => (
              <li key={o.id} data-terhapus={o.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 px-4 py-3">
                <div className="min-w-0 flex-1 basis-64">
                  <h2 className="font-semibold wrap-break-word">{o.nama}</h2>
                  <p className="text-[13px] text-muted-foreground">
                    {[o.jabatan, o.unit, o.nip ? `NIP ${o.nip}` : "Tanpa NIP"].filter(Boolean).join(", ")}
                  </p>
                  <p className="mt-1.5">
                    Dihapus{o.oleh && ` oleh ${o.oleh}`} pada <time dateTime={o.waktu}>{waktuWita(o.waktu)}</time>.
                    {o.keterangan && <span className="wrap-break-word"> {o.keterangan}</span>}
                  </p>
                </div>
                <PulihkanTombol url={`/api/komite-keperawatan/tenaga/${o.id}/pulihkan`} apa={o.nama} />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </FadeIn>
  );
}
