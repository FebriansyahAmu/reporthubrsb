import type { SaringDasbor } from "@/server/modules/komite-keperawatan/komkep.dasbor";

export const PATH_LAPORAN = "/komite-keperawatan/laporan";
export const API_EKSPOR = "/api/komite-keperawatan/laporan/ekspor";

/** Saringan yang terpasang saja; dipakai alamat halaman dan alamat unduhan. */
export const parameterSaring = (s: SaringDasbor): Record<string, string> => ({
  ...(s.profesi && { profesi: s.profesi }),
  ...(s.unit && { unit: s.unit }),
});
