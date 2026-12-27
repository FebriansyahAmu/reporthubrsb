import Link from "next/link";
import { Trash2 } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { FadeIn } from "@/components/motion/Motion";
import { buttonVariants } from "@/components/shadcn/button";
import { DokumenView, UnggahDokumen } from "@/features/komite-keperawatan/dokumen/DokumenView";
import { PilihTahun } from "@/features/komite-keperawatan/PilihTahun";
import { PATH_DOKUMEN, PATH_DOKUMEN_TERHAPUS } from "@/features/komite-keperawatan/program-kerja/tampilan";
import { cn } from "@/lib/cn";
import { tanggalHariIniWita } from "@/lib/format";
import { MODUL_KOMKEP_KEGIATAN } from "@/server/modules/komite-keperawatan/komkep.constants";
import { daftarDokumen, hitungDokumenTerhapus, tahunDokumen } from "@/server/modules/komite-keperawatan/komkep.dokumen.service";
import { bolehKegiatan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { requireModule } from "@/server/rbac/guard";

export const metadata = { title: "Dokumen · Komite Keperawatan · AuditTrail RS BOLTIM" };
export const dynamic = "force-dynamic";

/** Semua SK, surat, laporan, dan berkas kegiatan komite dalam satu tahun. */
export default async function DokumenPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireModule(MODUL_KOMKEP_KEGIATAN);
  const [sp, { boleh, disiplin }] = await Promise.all([searchParams, bolehKegiatan(user)]);
  const daftar = await tahunDokumen(disiplin);
  const hariIni = tanggalHariIniWita();
  const kini = Number(hariIni.slice(0, 4));
  const tahun = daftar.find((t) => String(t.tahun) === sp.tahun)?.tahun ?? daftar.find((t) => t.tahun === kini)?.tahun ?? kini;
  const [dokumen, terhapus] = await Promise.all([daftarDokumen(tahun, disiplin), boleh.hapus ? hitungDokumenTerhapus(disiplin) : 0]);

  return (
    <FadeIn className="tema-netral space-y-5">
      <PageHeader
        title="Dokumen"
        description="SK, surat, laporan, dan berkas kegiatan komite, dikelompokkan menurut tanggal dokumennya."
        action={
          <div className="flex flex-wrap gap-2">
            <PilihTahun path={PATH_DOKUMEN} tahun={tahun} daftar={daftar.map((t) => ({ tahun: t.tahun, ket: `${t.jumlah} dokumen` }))} />
            {boleh.buat && <UnggahDokumen hariIni={hariIni} disiplin={boleh.disiplin} />}
          </div>
        }
      />
      <DokumenView key={tahun} dokumen={dokumen} tahun={tahun} hariIni={hariIni} boleh={boleh} />
      {terhapus > 0 && (
        <Link
          href={PATH_DOKUMEN_TERHAPUS}
          prefetch={false}
          data-slot="button"
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-2 text-muted-foreground pointer-coarse:h-11")}
        >
          <Trash2 data-icon="inline-start" aria-hidden />
          Dokumen terhapus ({terhapus})
        </Link>
      )}
    </FadeIn>
  );
}
