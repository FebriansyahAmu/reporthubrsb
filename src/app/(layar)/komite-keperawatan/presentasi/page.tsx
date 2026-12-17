import { Presentasi } from "@/features/komite-keperawatan/presentasi/Presentasi";
import { MODUL_KOMKEP } from "@/server/modules/komite-keperawatan/komkep.constants";
import { dasborKomkep } from "@/server/modules/komite-keperawatan/komkep.service";
import { requireModule } from "@/server/rbac/guard";

export const metadata = { title: "Presentasi · Komite Keperawatan · AuditTrail RS BOLTIM" };
export const dynamic = "force-dynamic";

/** Mode presentasi (PRD §8.1): angka saja — tanpa nama dan NIP, apa pun izin pembacanya. */
export default async function PresentasiPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireModule(MODUL_KOMKEP);
  const sp = await searchParams;
  const d = await dasborKomkep({ get: (k) => (typeof sp[k] === "string" ? sp[k] : null) }, { sertakanNama: false });
  return <Presentasi d={d} />;
}
