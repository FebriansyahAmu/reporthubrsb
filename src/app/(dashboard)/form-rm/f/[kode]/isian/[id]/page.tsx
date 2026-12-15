import { HalamanIsian, METADATA_ISIAN } from "../../../../_isian/HalamanIsian";

export const metadata = METADATA_ISIAN;
export const dynamic = "force-dynamic";

/** Isian dibuka dari daftar satu formulir. */
export default async function IsianFormulirPage({
  params,
  searchParams,
}: {
  params: Promise<{ kode: string; id: string }>;
  searchParams: Promise<{ dari?: string | string[] }>;
}) {
  const [{ kode, id }, { dari }] = await Promise.all([params, searchParams]);
  return HalamanIsian({ id, pintu: "formulir", segmen: kode, dari });
}
