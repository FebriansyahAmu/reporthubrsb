/**
 * Rata-rata kunjungan per hari (murni, tanpa akses DB agar dapat diuji unit).
 *
 * Pembaginya mengikuti jam layanan:
 *  - Rawat jalan: HARI BUKA = hari yang ada kunjungan rawat jalannya, sama dengan
 *    baris 77 RL 3.5. Hari Minggu dan libur tidak menurunkan rata-rata poliklinik.
 *  - IGD & rawat inap (24 jam): HARI KALENDER, termasuk hari tanpa kunjungan.
 *    Hari yang belum terjadi tidak dihitung.
 */
import { selisihHari } from "@/server/modules/rl32/rl32.periode";
import { bagi } from "./pengunjung.dpjp";
import type { JenisLayanan, RataHarian } from "./pengunjung.types";

export function rataHarian(o: {
  total: number;
  jenis: JenisLayanan;
  from: string;
  to: string;
  /** Hari buka ruangan yang disaring; hanya dipakai untuk rawat jalan. */
  hariBuka: number;
  /** Hari ini (WITA), YYYY-MM-DD. */
  hariIni: string;
}): RataHarian {
  const dasar = o.jenis === 1 ? "buka" : "kalender";
  const sampai = o.to < o.hariIni ? o.to : o.hariIni;
  const hari = dasar === "buka" ? o.hariBuka : Math.max(0, selisihHari(o.from, sampai) + 1);
  return { nilai: hari > 0 ? bagi(o.total, hari) : null, hari, dasar };
}
