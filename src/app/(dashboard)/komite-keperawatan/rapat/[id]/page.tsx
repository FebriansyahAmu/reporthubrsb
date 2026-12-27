import { notFound } from "next/navigation";
import { LockKeyhole } from "lucide-react";
import { FadeIn } from "@/components/motion/Motion";
import { Card } from "@/components/shadcn/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/shadcn/empty";
import { DetailRapatView } from "@/features/komite-keperawatan/rapat/DetailRapatView";
import { KembaliKeRapat } from "@/features/komite-keperawatan/rapat/KembaliKeRapat";
import { tanggalBerhari } from "@/features/komite-keperawatan/rapat/tampilan";
import { MODUL_KOMKEP_KEGIATAN } from "@/server/modules/komite-keperawatan/komkep.constants";
import { bolehKegiatan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { rentangJam } from "@/server/modules/komite-keperawatan/komkep.rapat.aturan";
import { bacaRapat, pilihanJadwal, pilihanTenaga, salinanPeserta } from "@/server/modules/komite-keperawatan/komkep.rapat.service";
import { requireModule } from "@/server/rbac/guard";

// Judul tanpa judul rapatnya: judul tersimpan di riwayat browser komputer bersama.
export const metadata = { title: "Detail Rapat · Komite Keperawatan · AuditTrail RS BOLTIM" };
export const dynamic = "force-dynamic";

export default async function DetailRapatPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule(MODUL_KOMKEP_KEGIATAN);
  const { boleh, disiplin } = await bolehKegiatan(user);
  const r = await bacaRapat((await params).id, disiplin);
  if (!r) notFound();
  const kembali = <KembaliKeRapat tahun={r.tanggal.slice(0, 4)} />;

  if (r.tersamar) {
    return (
      <FadeIn className="tema-netral space-y-3">
        {kembali}
        <Card data-uji="rapat-tersamar">
          <Empty className="py-14">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <LockKeyhole aria-hidden />
              </EmptyMedia>
              <h1>
                <EmptyTitle>Rapat terbatas</EmptyTitle>
              </h1>
              <EmptyDescription>
                {tanggalBerhari(r.tanggal)}, {rentangJam(r)} WITA. Isinya hanya terbuka bagi pemegang izin disiplin.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </Card>
      </FadeIn>
    );
  }

  // Nama tenaga hanya dikirim ke yang memang bisa mengundang.
  const bolehUbah = boleh.ubah && r.bolehKelola && !r.dibatalkan;
  const bolehPeserta = bolehUbah && !r.ditetapkan;
  const [tenaga, salinan, jadwal] = await Promise.all([
    bolehPeserta ? pilihanTenaga() : [],
    bolehPeserta ? salinanPeserta(r, disiplin) : null,
    bolehUbah ? pilihanJadwal(r, disiplin) : [],
  ]);
  return (
    <FadeIn className="tema-netral space-y-3">
      {kembali}
      <DetailRapatView rapat={r} bahan={{ tenaga, salinan, jadwal }} boleh={boleh} />
    </FadeIn>
  );
}
