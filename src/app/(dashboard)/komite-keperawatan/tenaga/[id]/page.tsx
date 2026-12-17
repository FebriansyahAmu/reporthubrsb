import { notFound } from "next/navigation";
import { FadeIn } from "@/components/motion/Motion";
import { ProfilTenaga } from "@/features/komite-keperawatan/detail/ProfilTenaga";
import { MODUL_KOMKEP_TENAGA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { detailTenaga } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { hasModule, requireModule } from "@/server/rbac/guard";

// Judul tanpa nama orang: judul tersimpan di riwayat browser komputer bersama.
export const metadata = { title: "Detail Tenaga · Komite Keperawatan · AuditTrail RS BOLTIM" };
export const dynamic = "force-dynamic";

export default async function DetailTenagaPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule(MODUL_KOMKEP_TENAGA);
  const [d, ubah, hapus] = await Promise.all([
    detailTenaga((await params).id),
    hasModule(user, MODUL_KOMKEP_TENAGA, "update"),
    hasModule(user, MODUL_KOMKEP_TENAGA, "delete"),
  ]);
  if (!d) notFound();

  return (
    <FadeIn>
      {/* Yang terhapus hanya dikirim ke pemegang izin hapus, sama dengan halaman Data terhapus. */}
      <ProfilTenaga d={hapus ? d : { ...d, izinTerhapus: [] }} boleh={{ ubah, hapus }} />
    </FadeIn>
  );
}
