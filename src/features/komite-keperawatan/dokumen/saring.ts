/** Saringan halaman Dokumen: fungsi murni, disimpan di alamat halaman (kata kunci tidak). */
import { NAMA_BULAN } from "@/server/modules/komite-keperawatan/komkep.proker.aturan";
import { JENIS_DOKUMEN, KELOMPOK_PROKER } from "@/server/modules/komite-keperawatan/komkep.proker.constants";
import type { DokumenTampil } from "@/server/modules/komite-keperawatan/komkep.dokumen.service";

/** Dokumen tanpa subkomite. */
export const SELURUH_KOMITE = "KOMITE";

/** "" = tidak disaring. */
export type SaringDokumen = { bulan: string; jenis: string; kelompok: string };
export const SARING_KOSONG: SaringDokumen = { bulan: "", jenis: "", kelompok: "" };

/** Nilai yang tidak dikenal diabaikan, bukan menghasilkan daftar kosong. */
export function uraiSaringDokumen(q: Pick<URLSearchParams, "get">): SaringDokumen {
  const ambil = (kunci: string, sah: (v: string) => boolean) => {
    const v = q.get(kunci) ?? "";
    return sah(v) ? v : "";
  };
  return {
    bulan: ambil("bulan", (v) => /^([1-9]|1[0-2])$/.test(v)),
    jenis: ambil("jenis", (v) => Object.hasOwn(JENIS_DOKUMEN, v)),
    kelompok: ambil("kelompok", (v) => v === SELURUH_KOMITE || Object.hasOwn(KELOMPOK_PROKER, v)),
  };
}

const rapi = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

type Dicari = Pick<DokumenTampil, "judul" | "nomor" | "jenis" | "tanggal" | "kelompok" | "asal">;
/** Setiap kata harus ada di judul, nomor, jenis, atau nama kegiatan asalnya. */
export function saringDokumen<T extends Dicari>(dokumen: readonly T[], s: SaringDokumen, cari: string): T[] {
  const kata = rapi(cari).split(" ").filter(Boolean);
  return dokumen.filter((d) => {
    if (s.bulan && Number(d.tanggal.slice(5, 7)) !== Number(s.bulan)) return false;
    if (s.jenis && d.jenis !== s.jenis) return false;
    if (s.kelompok && (d.kelompok ?? SELURUH_KOMITE) !== s.kelompok) return false;
    const isi = rapi([d.judul, d.nomor, JENIS_DOKUMEN[d.jenis], d.asal?.label].filter(Boolean).join(" "));
    return kata.every((k) => isi.includes(k));
  });
}

/** Per bulan, mengikuti urutan daftarnya. */
export function perBulan<T extends Pick<DokumenTampil, "tanggal">>(dokumen: readonly T[]): { kunci: string; label: string; isi: T[] }[] {
  const peta = new Map<string, T[]>();
  for (const d of dokumen) {
    const kunci = d.tanggal.slice(0, 7);
    peta.set(kunci, [...(peta.get(kunci) ?? []), d]);
  }
  return [...peta].map(([kunci, isi]) => ({ kunci, label: `${NAMA_BULAN[Number(kunci.slice(5)) - 1]} ${kunci.slice(0, 4)}`, isi }));
}
