import { PageHeader } from "@/components/layout/PageHeader";
import { FadeIn } from "@/components/motion/Motion";
import { Card } from "@/components/shadcn/card";
import { PilihTahun } from "@/features/komite-keperawatan/PilihTahun";
import { BelumDibuat } from "@/features/komite-keperawatan/program-kerja/BelumDibuat";
import { ProgramKerjaView } from "@/features/komite-keperawatan/program-kerja/ProgramKerjaView";
import { PATH_PROKER } from "@/features/komite-keperawatan/program-kerja/tampilan";
import { tanggalHariIniWita } from "@/lib/format";
import { bolehKegiatan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { MODUL_KOMKEP_KEGIATAN } from "@/server/modules/komite-keperawatan/komkep.constants";
import { bacaProker, daftarTahun, type PilihanTahun } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { requireModule } from "@/server/rbac/guard";

export const metadata = { title: "Program Kerja · Komite Keperawatan · AuditTrail RS BOLTIM" };
export const dynamic = "force-dynamic";

const KET: Record<PilihanTahun["keadaan"], string> = { BELUM: "Belum dibuat", DRAF: "Draf", DITETAPKAN: "Ditetapkan" };

/** Program kerja setahun: jadwal, pelaksanaan, capaian, dan laporan evaluasi bulanannya. */
export default async function ProgramKerjaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireModule(MODUL_KOMKEP_KEGIATAN);
  const [sp, daftar, { boleh, disiplin }] = await Promise.all([searchParams, daftarTahun(), bolehKegiatan(user)]);
  // Tahun yang tidak dikenal (alamat lama atau salah ketik) → tahun berjalan.
  const kini = Number(tanggalHariIniWita().slice(0, 4));
  const { tahun } = daftar.find((t) => String(t.tahun) === sp.tahun) ?? daftar.find((t) => t.tahun === kini) ?? daftar[0];
  const data = await bacaProker(tahun, disiplin);

  return (
    <FadeIn className="tema-netral space-y-5">
      <PageHeader
        title="Program Kerja"
        description="Rencana kegiatan setahun, pelaksanaannya, dan evaluasi tiap bulan."
        action={<PilihTahun path={PATH_PROKER} tahun={tahun} daftar={daftar.map((t) => ({ tahun: t.tahun, ket: KET[t.keadaan] }))} />}
      />
      {data ? (
        // Tahun lain = halaman lain: mode mengatur jadwal dan pilihan bulan tidak terbawa.
        <ProgramKerjaView key={tahun} data={data} daftar={daftar} boleh={boleh} />
      ) : (
        <Card className="py-0">
          <BelumDibuat tahun={tahun} daftar={daftar} bolehBuat={boleh.buat} />
        </Card>
      )}
    </FadeIn>
  );
}
