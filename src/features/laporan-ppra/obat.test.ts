import { describe, expect, it } from "vitest";
import type { ItemPetaObat } from "@/server/modules/ppra/ppra.types";
import { bagianObat, cocokObat, tujuanObat } from "./obat";

const o = (x: Partial<ItemPetaObat> = {}): ItemPetaObat => ({
  id: 1, nama: "Cefixime Trihydrate 200 mg", kategori: "Tablet", aktif: true, zat: "sefiksim", daftar: true, status: "dihitung", bawaan: "dihitung", pemakaian: 0, diaturOleh: null, diaturAt: null, ...x,
});

describe("panel daftar obat PPRA", () => {
  it("membagi menurut status; di luar daftar hanya yang dihitung", () => {
    const b = bagianObat([o(), o({ id: 2, daftar: false }), o({ id: 3, status: "cek", zat: null, daftar: false }), o({ id: 4, status: "tidak", daftar: false })]);
    expect(Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.map((x) => x.id)]))).toEqual({ dihitung: [1, 2], luar: [2], cek: [3], tidak: [4] });
  });
  it("mencari per kata, urutan bebas", () => {
    for (const k of ["", "  ", "cefixime 200", "200 CEFIX"]) expect(cocokObat(o(), k)).toBe(true);
    expect(cocokObat(o(), "cefixime 100")).toBe(false);
  });
  it("pilihan yang sama dengan bawaan menghapus pengaturan", () => {
    expect(tujuanObat(o({ status: "tidak" }), "dihitung")).toBe("bawaan");
    expect(tujuanObat(o(), "tidak")).toBe("kecualikan");
    expect(tujuanObat(o({ bawaan: "tidak", status: "tidak" }), "dihitung")).toBe("hitung");
    expect(tujuanObat(o({ bawaan: "cek", status: "cek" }), "tidak")).toBe("kecualikan");
  });
});
