import Link from "next/link";
import { ArchiveRestore, ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { FadeIn } from "@/components/motion/Motion";
import { buttonVariants } from "@/components/shadcn/button";
import { Card } from "@/components/shadcn/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/shadcn/empty";
import { API_DOKUMEN, PATH_DOKUMEN } from "@/features/komite-keperawatan/program-kerja/tampilan";
import { PulihkanTombol } from "@/features/komite-keperawatan/PulihkanTombol";
import { tanggalPanjang, waktuWita } from "@/features/komite-keperawatan/tampilan";
import { cn } from "@/lib/cn";
import { MODUL_KOMKEP_KEGIATAN } from "@/server/modules/komite-keperawatan/komkep.constants";
import { dokumenTerhapus } from "@/server/modules/komite-keperawatan/komkep.dokumen.service";
import { aksesDisiplin } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { JENIS_DOKUMEN } from "@/server/modules/komite-keperawatan/komkep.proker.constants";
import { requireModule } from "@/server/rbac/guard";

export const metadata = { title: "Dokumen Terhapus · Komite Keperawatan · AuditTrail RS BOLTIM" };
export const dynamic = "force-dynamic";

/** Dokumen yang dihapus atau diganti: siapa, mengapa, dan tombol memulihkan. */
export default async function DokumenTerhapusPage() {
  const user = await requireModule(MODUL_KOMKEP_KEGIATAN, "delete");
  const dokumen = await dokumenTerhapus(await aksesDisiplin(user));

  return (
    <FadeIn className="tema-netral space-y-3">
      <Link
        href={PATH_DOKUMEN}
        data-slot="button"
        className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-2 text-muted-foreground pointer-coarse:h-11")}
      >
        <ArrowLeft data-icon="inline-start" aria-hidden />
        Dokumen
      </Link>
      <PageHeader title="Dokumen terhapus" description="Berkasnya masih tersimpan. Yang dipulihkan kembali ke tempat asalnya." />
      {dokumen.length === 0 ? (
        <Card>
          <Empty className="py-14">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ArchiveRestore aria-hidden />
              </EmptyMedia>
              <EmptyTitle>Tidak ada dokumen yang dihapus</EmptyTitle>
              <EmptyDescription>Dokumen yang dihapus atau diganti muncul di sini dan bisa dipulihkan.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </Card>
      ) : (
        <Card className="gap-0 py-0">
          <ul className="divide-y">
            {dokumen.map((d) => (
              <li key={d.id} data-terhapus={d.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 px-4 py-3">
                <div className="min-w-0 flex-1 basis-64">
                  <h2 className="font-semibold wrap-anywhere">{d.judul}</h2>
                  <p className="text-[13px] wrap-anywhere text-muted-foreground">
                    {[JENIS_DOKUMEN[d.jenis], d.nomor && `nomor ${d.nomor}`, tanggalPanjang(d.tanggal), d.asal?.label].filter(Boolean).join(", ")}
                  </p>
                  <p className="mt-1.5 wrap-anywhere">
                    {d.penghapus ? `Dihapus oleh ${d.penghapus}` : "Diganti"} pada <time dateTime={d.dihapusAt}>{waktuWita(d.dihapusAt)}</time>. {d.alasan}
                  </p>
                </div>
                {d.bolehKelola && <PulihkanTombol url={`${API_DOKUMEN}/${d.id}/pulihkan`} apa={d.judul} />}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </FadeIn>
  );
}
