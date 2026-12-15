import { HalamanIsian, METADATA_ISIAN } from "../../../../_isian/HalamanIsian";

export const metadata = METADATA_ISIAN;
export const dynamic = "force-dynamic";

/** Isian dibuka dari pasien. `nopen` = episode, atau `belum-terdaftar` untuk isian yang belum tertaut. */
export default async function IsianPasienPage({ params }: { params: Promise<{ nopen: string; id: string }> }) {
  const { nopen, id } = await params;
  return HalamanIsian({ id, pintu: "pasien", segmen: nopen, dari: nopen });
}
