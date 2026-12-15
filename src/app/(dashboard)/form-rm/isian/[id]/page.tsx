import { HalamanIsian } from "../../_isian/HalamanIsian";

export const dynamic = "force-dynamic";

/**
 * Alamat netral `/form-rm/isian/<id>` (tautan lama, halaman cetak) → selalu
 * dialihkan ke alamat di bawah pasiennya. Tanpa loading.tsx agar pengalihan
 * berupa status HTTP asli.
 */
export default async function IsianNetralPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ dari?: string | string[] }>;
}) {
  const [{ id }, { dari }] = await Promise.all([params, searchParams]);
  return HalamanIsian({ id, pintu: "pasien", segmen: null, dari });
}
