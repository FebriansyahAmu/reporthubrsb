/** Saringan dan pengelompokan daftar rapat: fungsi murni. Saringannya disimpan di alamat halaman. */
import { JENIS_RAPAT, PENYELENGGARA, type JenisRapat, type Penyelenggara } from "@/server/modules/komite-keperawatan/komkep.rapat.constants";
import type { BarisDaftarRapat, RapatRingkas, TindakBerasal } from "@/server/modules/komite-keperawatan/komkep.rapat.service";

/** "" = tidak disaring. */
export type SaringRapat = { jenis: JenisRapat | ""; penyelenggara: Penyelenggara | "" };

/** Nilai yang tidak dikenal diabaikan, bukan menghasilkan daftar kosong. */
export function uraiSaringRapat(q: Pick<URLSearchParams, "get">): SaringRapat {
  const [jenis, penyelenggara] = [q.get("jenis") ?? "", q.get("penyelenggara") ?? ""];
  return {
    jenis: Object.hasOwn(JENIS_RAPAT, jenis) ? (jenis as JenisRapat) : "",
    penyelenggara: Object.hasOwn(PENYELENGGARA, penyelenggara) ? (penyelenggara as Penyelenggara) : "",
  };
}

/** Yang tersamar tidak ikut begitu ada saringan: muncul atau tidaknya akan membocorkan jenis dan penyelenggaranya. */
export const saringRapat = (rapat: readonly BarisDaftarRapat[], s: SaringRapat): BarisDaftarRapat[] =>
  rapat.filter((r) =>
    r.tersamar ? !s.jenis && !s.penyelenggara : (!s.jenis || r.jenis === s.jenis) && (!s.penyelenggara || r.penyelenggara === s.penyelenggara),
  );

export type KelompokDaftar = { perluHasil: RapatRingkas[]; akanDatang: BarisDaftarRapat[]; sudahLewat: BarisDaftarRapat[] };
/** Yang perlu dikerjakan dan yang akan datang urut maju; yang sudah lewat terbaru dulu. */
export function kelompokkanRapat(rapat: readonly BarisDaftarRapat[], hariIni: string): KelompokDaftar {
  const hasil: KelompokDaftar = { perluHasil: [], akanDatang: [], sudahLewat: [] };
  for (const r of rapat) {
    if (r.tersamar) (r.lewat ? hasil.sudahLewat : hasil.akanDatang).push(r);
    else if (r.keadaan === "PERLU_HASIL") hasil.perluHasil.push(r);
    else if (r.keadaan === "TERJADWAL" || (r.keadaan === "DIBATALKAN" && r.tanggal >= hariIni)) hasil.akanDatang.push(r);
    else hasil.sudahLewat.push(r);
  }
  hasil.sudahLewat.reverse();
  return hasil;
}

/** Tindak lanjut mengikuti saringan penyelenggara rapatnya. */
export const saringTindak = (tindak: readonly TindakBerasal[], s: SaringRapat): TindakBerasal[] =>
  tindak.filter((t) => !s.penyelenggara || t.rapat.penyelenggara === s.penyelenggara);
