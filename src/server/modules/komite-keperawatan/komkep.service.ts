import "server-only";
import { tanggalHariIniWita } from "@/lib/format";
import { AMBANG_BULAN } from "./komkep.constants";
import { opsiUnitDasbor, susunDasbor, uraiSaringDasbor, type Dasbor } from "./komkep.dasbor";
import { bacaDasbor } from "./komkep.dal";

export type DasborKomkep = Dasbor & { hariIni: string; ambangBulan: number };

/**
 * Dashboard & presentasi (PRD §8.1). `cari` = parameter alamat (profesi, unit).
 * Nama orang hanya disertakan untuk pemegang `komite-keperawatan.tenaga`.
 */
export async function dasborKomkep(cari: { get(k: string): string | null }, opsi: { sertakanNama: boolean }): Promise<DasborKomkep> {
  const hariIni = tanggalHariIniWita();
  const semua = await bacaDasbor();
  const saring = uraiSaringDasbor(cari, opsiUnitDasbor(semua));
  return { ...susunDasbor(semua, saring, hariIni, AMBANG_BULAN, opsi), hariIni, ambangBulan: AMBANG_BULAN };
}
