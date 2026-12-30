import { CircleCheck, Hourglass } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { FadeIn } from "@/components/motion/Motion";
import { Badge } from "@/components/shadcn/badge";
import { BelumAdaData } from "@/features/komite-keperawatan/BelumAdaData";
import { parameterSaring, PATH_LAPORAN } from "@/features/komite-keperawatan/laporan/alamat";
import { LaporanView } from "@/features/komite-keperawatan/laporan/LaporanView";
import { SaringLaporan } from "@/features/komite-keperawatan/laporan/SaringLaporan";
import { UnduhLaporan } from "@/features/komite-keperawatan/laporan/UnduhLaporan";
import { PilihTahun } from "@/features/komite-keperawatan/PilihTahun";
import { tanggalPanjang } from "@/features/komite-keperawatan/tampilan";
import { MODUL_KOMKEP, MODUL_KOMKEP_PENGATURAN, MODUL_KOMKEP_TENAGA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { aksesLaporan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { tersaring } from "@/server/modules/komite-keperawatan/komkep.laporan.dokumen";
import { bacaLaporan } from "@/server/modules/komite-keperawatan/komkep.laporan.service";
import { bacaPenandatangan } from "@/server/modules/komite-keperawatan/komkep.pengaturan";
import { hasModule, requireModule } from "@/server/rbac/guard";

export const metadata = { title: "Laporan · Komite Keperawatan · AuditTrail RS BOLTIM" };
export const dynamic = "force-dynamic";

/** Laporan setahun (PRD Laporan §6): angka saja. Tahun dan saringannya di alamat. */
export default async function LaporanKomkepPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireModule(MODUL_KOMKEP);
  const [sp, akses, cetak, bolehUnduh, bolehImpor, bolehAtur] = await Promise.all([
    searchParams,
    aksesLaporan(user, "view"),
    aksesLaporan(user, "print"),
    hasModule(user, MODUL_KOMKEP, "print"),
    hasModule(user, MODUL_KOMKEP_TENAGA, "create"),
    hasModule(user, MODUL_KOMKEP_PENGATURAN, "update"),
  ]);
  const [{ laporan: l, daftarTahun }, ttd] = await Promise.all([
    bacaLaporan({ get: (k) => (typeof sp[k] === "string" ? sp[k] : null) }, akses),
    bolehUnduh && bolehAtur ? bacaPenandatangan() : null,
  ]);

  return (
    <FadeIn className="tema-netral space-y-5">
      <PageHeader
        title="Laporan tahunan"
        description={akses.kegiatan ? "Tenaga, SIP, rapat, dan program kerja dalam satu tahun." : "Tenaga dan SIP dalam satu tahun."}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <PilihTahun path={PATH_LAPORAN} tahun={l.tahun} daftar={daftarTahun} saring={parameterSaring(l.saring)} />
            {bolehUnduh && l.adaTenaga && (
              <UnduhLaporan
                tahun={l.tahun}
                saring={l.saring}
                boleh={{ nama: cetak.tenaga, disiplin: cetak.disiplin }}
                isiPenandatangan={Boolean(ttd?.siap && !(ttd.isian.ketuaNama && ttd.isian.direkturNama))}
              />
            )}
          </div>
        }
      />
      {l.adaTenaga ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
            <p data-uji="posisi" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground">
              <Badge variant={l.sementara ? "warning" : "success"}>
                {l.sementara ? <Hourglass aria-hidden /> : <CircleCheck aria-hidden />}
                {l.sementara ? "Sementara" : `Tahun ${l.tahun}`}
              </Badge>
              {l.sementara ? `Tahun belum berakhir. Dihitung sampai ${tanggalPanjang(l.posisi)}.` : `Keadaan per ${tanggalPanjang(l.posisi)}.`}
            </p>
            <SaringLaporan tahun={l.tahun} saring={l.saring} opsiUnit={l.opsiUnit} />
          </div>
          {tersaring(l) && (akses.kegiatan || akses.disiplin) && (
            <p className="text-[13px] text-muted-foreground">Saringan berlaku untuk tenaga dan SIP. Bagian lain selalu seluruh komite.</p>
          )}
          <LaporanView l={l} bukaTenaga={akses.tenaga} />
        </>
      ) : (
        <BelumAdaData bolehImpor={bolehImpor} />
      )}
    </FadeIn>
  );
}
