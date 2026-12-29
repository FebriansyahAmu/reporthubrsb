import type { TujuanObat } from "@/server/modules/ppra/ppra.schema";
import type { ItemPetaObat } from "@/server/modules/ppra/ppra.types";

/** Aturan panel daftar obat (murni, tanpa React). */

/** `luar` = bagian dari `dihitung` yang tidak ada di daftar 22 obat PPRA. */
export type BagianObat = "dihitung" | "luar" | "cek" | "tidak";
export type PilihanObat = "dihitung" | "tidak";

export function bagianObat(obat: readonly ItemPetaObat[]): Record<BagianObat, ItemPetaObat[]> {
  const pilih = (s: ItemPetaObat["status"]) => obat.filter((o) => o.status === s);
  const dihitung = pilih("dihitung");
  return { dihitung, luar: dihitung.filter((o) => !o.daftar), cek: pilih("cek"), tidak: pilih("tidak") };
}

/** Semua kata harus ada, urutannya bebas: "cefixime 200" cocok dengan "Cefixime Trihydrate 200 mg". */
export function cocokObat(o: ItemPetaObat, cari: string): boolean {
  const nama = o.nama.toLowerCase();
  return cari.toLowerCase().split(/\s+/).every((k) => nama.includes(k));
}

/** Pilihan yang sama dengan bawaan tidak perlu disimpan: obat kembali mengikuti pengenalan nama. */
export const tujuanObat = (o: ItemPetaObat, v: PilihanObat): TujuanObat => (v === o.bawaan ? "bawaan" : v === "dihitung" ? "hitung" : "kecualikan");
