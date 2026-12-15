import { HalamanIsian, METADATA_ISIAN } from "../../../_isian/HalamanIsian";

export const metadata = METADATA_ISIAN;
export const dynamic = "force-dynamic";

/** Isian dibuka dari Riwayat Pengisian. */
export default async function IsianRiwayatPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ dari?: string | string[] }>;
}) {
  const [{ id }, { dari }] = await Promise.all([params, searchParams]);
  return HalamanIsian({ id, pintu: "riwayat", dari });
}
