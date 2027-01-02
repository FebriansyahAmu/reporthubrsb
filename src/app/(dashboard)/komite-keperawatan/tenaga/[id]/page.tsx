import { notFound } from "next/navigation";
import type { SessionUser } from "@/server/auth/session";
import { FadeIn } from "@/components/motion/Motion";
import { ProfilTenaga } from "@/features/komite-keperawatan/detail/ProfilTenaga";
import { MODUL_KOMKEP_PELATIHAN, MODUL_KOMKEP_TENAGA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { bolehDisiplin, bolehPelatihan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { pelatihanOrang } from "@/server/modules/komite-keperawatan/komkep.pelatihan.service";
import { detailTenaga } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { hasModule, requireModule } from "@/server/rbac/guard";

// Judul tanpa nama orang: judul tersimpan di riwayat browser komputer bersama.
export const metadata = { title: "Detail Tenaga · Komite Keperawatan · AuditTrail RS BOLTIM" };
export const dynamic = "force-dynamic";

/** null = bukan pemegang izin pelatihan. */
async function bacaPelatihan(user: SessionUser, id: string) {
  if (!(await hasModule(user, MODUL_KOMKEP_PELATIHAN))) return null;
  const [data, boleh] = await Promise.all([pelatihanOrang(id), bolehPelatihan(user)]);
  return { data, boleh };
}

export default async function DetailTenagaPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule(MODUL_KOMKEP_TENAGA);
  const [{ id }, disiplin] = await Promise.all([params, bolehDisiplin(user)]);
  const [d, ubah, hapus, pelatihan] = await Promise.all([
    detailTenaga(id, disiplin.lihat),
    hasModule(user, MODUL_KOMKEP_TENAGA, "update"),
    hasModule(user, MODUL_KOMKEP_TENAGA, "delete"),
    bacaPelatihan(user, id),
  ]);
  if (!d) notFound();
  // Yang terhapus hanya dikirim ke pemegang izin hapusnya, sama dengan halaman Data terhapus.
  if (!hapus) d.izinTerhapus = [];
  if (d.disiplin && !disiplin.hapus) d.disiplin.terhapus = [];

  return (
    <FadeIn className="tema-netral">
      <ProfilTenaga d={d} boleh={{ ubah, hapus }} bolehDisiplin={disiplin} pelatihan={pelatihan} />
    </FadeIn>
  );
}
