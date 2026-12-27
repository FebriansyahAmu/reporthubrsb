import { PageHeader } from "@/components/layout/PageHeader";
import { FadeIn } from "@/components/motion/Motion";
import { PilihTahun } from "@/features/komite-keperawatan/PilihTahun";
import { DaftarRapatView, JadwalkanRapat } from "@/features/komite-keperawatan/rapat/DaftarRapatView";
import { PATH_RAPAT } from "@/features/komite-keperawatan/rapat/tampilan";
import { MODUL_KOMKEP_KEGIATAN } from "@/server/modules/komite-keperawatan/komkep.constants";
import { bolehKegiatan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { kiniWita } from "@/server/modules/komite-keperawatan/komkep.rapat.aturan";
import { daftarRapat, daftarTindak, sumberPeserta, tahunRapat } from "@/server/modules/komite-keperawatan/komkep.rapat.service";
import { requireModule } from "@/server/rbac/guard";

export const metadata = { title: "Rapat · Komite Keperawatan · AuditTrail RS BOLTIM" };
export const dynamic = "force-dynamic";

/** Jadwal rapat setahun dan tindak lanjut lintas rapat. Rapat terbatas sudah disaring di layanannya. */
export default async function RapatPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireModule(MODUL_KOMKEP_KEGIATAN);
  const [sp, { boleh, disiplin }] = await Promise.all([searchParams, bolehKegiatan(user)]);
  const kini = kiniWita();
  const daftar = await tahunRapat(disiplin, kini);
  // Tahun yang tidak dikenal (alamat lama atau salah ketik) → tahun berjalan.
  const { tahun } = daftar.find((t) => String(t.tahun) === sp.tahun) ?? daftar.find((t) => t.tahun === Number(kini.tanggal.slice(0, 4))) ?? daftar[0];
  const [rapat, tindak, sumber] = await Promise.all([
    daftarRapat(tahun, disiplin, kini),
    daftarTindak(tahun, disiplin, kini),
    boleh.buat ? sumberPeserta(disiplin) : [],
  ]);
  const tempat = [...new Set(rapat.flatMap((r) => (r.tersamar || !r.tempat ? [] : [r.tempat])))];
  const jadwalkan = boleh.buat ? <JadwalkanRapat hariIni={kini.tanggal} disiplin={boleh.disiplin} sumber={sumber} tempat={tempat} /> : undefined;

  return (
    <FadeIn className="tema-netral space-y-5">
      <PageHeader
        title="Rapat"
        description="Jadwal, notula, dan tindak lanjut rapat komite serta subkomite."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <PilihTahun path={PATH_RAPAT} tahun={tahun} daftar={daftar.map((t) => ({ tahun: t.tahun, ket: `${t.jumlah} rapat` }))} />
            {jadwalkan}
          </div>
        }
      />
      <DaftarRapatView
        rapat={rapat}
        tindak={tindak}
        tahun={tahun}
        hariIni={kini.tanggal}
        tahunLain={daftar.filter((t) => t.tahun !== tahun && t.perluHasil > 0)}
        boleh={boleh}
        jadwalkan={jadwalkan}
      />
    </FadeIn>
  );
}
