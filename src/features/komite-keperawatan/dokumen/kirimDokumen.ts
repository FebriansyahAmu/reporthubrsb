import { siapkanBerkas, type BerkasSiap } from "@/features/form-rm/berkas/siapkanBerkas";
import { apiUploadProgres } from "@/lib/api-client";
import { API_DOKUMEN } from "../program-kerja/tampilan";
import type { TautanDokumen } from "@/server/modules/komite-keperawatan/komkep.proker.constants";
import type { IsianDokumen } from "@/server/modules/komite-keperawatan/komkep.proker.isian";

/** Tempat dokumen diunggah; `tautan` "" = berdiri sendiri. */
export type AsalDokumen = { tautan: TautanDokumen; tautanId: string };

export function kirimDokumen(isian: IsianDokumen, asal: AsalDokumen, siap: BerkasSiap, onProgres?: (bagian: number) => void) {
  const fd = new FormData();
  for (const [k, v] of Object.entries({ ...isian, ...asal })) fd.append(k, v);
  fd.append("berkas", siap.isi, siap.nama);
  return apiUploadProgres<{ id: string; berubah: boolean }>(API_DOKUMEN, fd, { onProgres });
}

export const kirimBerkasLangsung = async (file: File, isian: IsianDokumen, asal: AsalDokumen, onProgres: (bagian: number) => void) =>
  kirimDokumen(isian, asal, await siapkanBerkas(file), onProgres);
