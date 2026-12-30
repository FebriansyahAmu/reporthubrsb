import { LAYANAN_PPRA, type LayananPpra } from "./ppra.constants";
import { namaZat } from "./ppra.hitung";
import type { PpraEkspor } from "./ppra.schema";
import type { BarisPpra, PpraResult } from "./ppra.types";

/** Teks bersama layar dan Excel, supaya penjelasan datanya selalu sama. Murni, aman untuk klien. */

const angkaFmt = new Intl.NumberFormat("id-ID");
export const angkaId = (n: number) => angkaFmt.format(n);

export const labelLayanan = (l: LayananPpra | null) => (l ? LAYANAN_PPRA[l].label : "Lainnya");

export const masihDirawat = (b: BarisPpra) => b.masuk !== null && b.keluar === null;

/** "Obat A (3 item); Obat B (1 item)" */
export const teksCek = (r: PpraResult) => r.luar.cek.map((o) => `${o.nama} (${angkaId(o.item)} item)`).join("; ");

/** Hal pada data yang memengaruhi cara membaca laporannya. */
export function catatanPpra(r: PpraResult): string[] {
  const { batal, ditulisUlang, dihapus } = r.luar;
  const { item, tanpaDosis } = r.ringkas;
  const luar = [
    batal > 0 && `${angkaId(batal)} item dari resep atau kunjungan yang dibatalkan`,
    ditulisUlang > 0 && `${angkaId(ditulisUlang)} item dari resep yang tidak pernah sampai di farmasi (biasanya ditulis ulang di resep lain)`,
    dihapus > 0 && `${angkaId(dihapus)} item yang dihapus dari resepnya`,
  ].filter(Boolean);
  return [
    r.periode.berjalan && "Periode ini belum berakhir: resep dihitung sampai saat ini.",
    "Satu baris adalah satu antibiotik di satu resep. Nama obat menurut yang diresepkan dokter; farmasi bisa menyerahkan merek, kekuatan, atau sediaan lain.",
    "Dosis ditulis persis seperti di resep. Aturan pakai disusun dari frekuensi, rute, dan keterangan yang dipilih dokter, sehingga kadang berbeda dengan pola di dosisnya.",
    tanpaDosis > 0 && `Dosis tidak ditulis dokter pada ${angkaId(tanpaDosis)} dari ${angkaId(item)} item di laporan ini.`,
    "DPJP adalah dokter penanggung jawab pasien di tempat resep ditulis; dokter yang tercantum di resepnya bisa berbeda.",
    "Tanggal masuk, tanggal keluar, dan LOS adalah masa rawat inap (tanggal keluar dikurangi tanggal masuk). Resep IGD mengikuti rawat inapnya bila pasien kemudian dirawat; pasien rawat jalan dikosongkan, pasien yang masih dirawat belum punya tanggal keluar.",
    "Diagnosa dan tindakan mengikuti rekam medis yang sudah dikode, diagnosa utama lebih dulu. Kosong berarti belum dicatat di SIMGOS.",
    luar.length > 0 && `Tidak dihitung pada periode ini: ${luar.join("; ")}.`,
    !r.petaSiap && "Tabel pengaturan obat belum dibuat di database aplikasi, jadi antibiotik dikenali dari namanya saja.",
  ].filter((x): x is string => !!x);
}

/** Saringan yang terpasang, tanpa kata kunci (bisa berisi nama pasien). */
export function saringanPpra(q: PpraEkspor): string {
  return [
    `Layanan: ${q.layanan === "semua" ? "semua" : LAYANAN_PPRA[q.layanan].label}`,
    `Antibiotik: ${q.obat ? namaZat(q.obat) : "semua"}`,
    q.cari && "Disaring menurut pasien",
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Nama berkas aman (tanggal sudah tervalidasi schema). */
export const namaBerkasPpra = (r: PpraResult) => `Laporan-PPRA_${r.periode.from}_sd_${r.periode.to}.xlsx`;
