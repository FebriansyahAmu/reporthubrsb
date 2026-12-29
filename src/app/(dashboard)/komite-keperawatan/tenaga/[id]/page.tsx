import { notFound } from "next/navigation";
import { FadeIn } from "@/components/motion/Motion";
import { ProfilTenaga } from "@/features/komite-keperawatan/detail/ProfilTenaga";
import { MODUL_KOMKEP_TENAGA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { bolehDisiplin } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { detailTenaga } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { hasModule, requireModule } from "@/server/rbac/guard";

// Judul tanpa nama orang: judul tersimpan di riwayat browser komputer bersama.
export const metadata = { title: "Detail Tenaga · Komite Keperawatan · AuditTrail RS BOLTIM" };
export const dynamic = "force-dynamic";

export default async function DetailTenagaPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule(MODUL_KOMKEP_TENAGA);
  const disiplin = await bolehDisiplin(user);
  const [d, ubah, hapus] = await Promise.all([
    detailTenaga((await params).id, disiplin.lihat),
    hasModule(user, MODUL_KOMKEP_TENAGA, "update"),
    hasModule(user, MODUL_KOMKEP_TENAGA, "delete"),
  ]);
  if (!d) notFound();
  // Yang terhapus hanya dikirim ke pemegang izin hapusnya, sama dengan halaman Data terhapus.
  if (!hapus) d.izinTerhapus = [];
  if (d.disiplin && !disiplin.hapus) d.disiplin.terhapus = [];

  return (
    <FadeIn>
      <ProfilTenaga d={d} boleh={{ ubah, hapus }} bolehDisiplin={disiplin} />
    </FadeIn>
  );
}
