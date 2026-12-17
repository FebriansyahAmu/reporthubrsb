import "server-only";
import { tanggalHariIniWita } from "@/lib/format";
import { ringkas, type RingkasanKredensial } from "./komkep.aturan";
import { AMBANG_BULAN } from "./komkep.constants";
import { bacaKredensial } from "./komkep.dal";

export type RingkasanKomkep = RingkasanKredensial & { hariIni: string; ambangBulan: number };

/** Angka rekap modul — tanpa nama atau NIP, aman untuk pemegang `komite-keperawatan` saja. */
export async function ringkasanKomkep(): Promise<RingkasanKomkep> {
  const hariIni = tanggalHariIniWita();
  return { ...ringkas(await bacaKredensial(), hariIni, AMBANG_BULAN), hariIni, ambangBulan: AMBANG_BULAN };
}
