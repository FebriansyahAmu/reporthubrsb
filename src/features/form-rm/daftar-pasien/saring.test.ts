import { describe, expect, it } from "vitest";
import { adaParam, keQuery, labelRentang, PINTASAN, pintasanCocok, potongSorot, rentangPintasan, saringBawaan, uraiSaring } from "./saring";

const HARI_INI = "2026-12-15";
const urai = (qs: string) => uraiSaring(new URLSearchParams(qs), HARI_INI);

describe("uraiSaring / keQuery", () => {
  it("tanpa parameter = bawaan 7 hari, dan bawaan tidak ditulis ke URL", () => {
    expect(urai("")).toEqual({ dari: "2026-12-09", sampai: HARI_INI, jenis: null, ruangan: "", kelengkapan: "semua", halaman: 1 });
    expect(keQuery(saringBawaan(HARI_INI), HARI_INI)).toBe("");
    expect(adaParam(new URLSearchParams("x=1"))).toBe(false);
  });

  it("bolak-balik tanpa kehilangan nilai", () => {
    const qs = "dari=2026-11-01&sampai=2026-11-30&layanan=ri&ruangan=101020101&kelengkapan=belum&hal=3";
    expect(keQuery(urai(qs), HARI_INI)).toBe(qs);
  });

  it("nilai rusak → bawaan; tanggal dijepit ke hari ini & dari ≤ sampai", () => {
    expect(urai("dari=2026-02-31&layanan=xx&ruangan=1;DROP&kelengkapan=y&hal=-2")).toEqual(saringBawaan(HARI_INI));
    expect(urai("dari=2026-12-10&sampai=2030-01-01")).toMatchObject({ dari: "2026-12-10", sampai: HARI_INI });
    expect(urai("dari=2026-12-12&sampai=2026-12-01")).toMatchObject({ dari: "2026-12-01", sampai: "2026-12-01" });
    expect(urai("sampai=2026-11-07")).toMatchObject({ dari: "2026-11-01", sampai: "2026-11-07" });
  });
});

describe("rentang tanggal", () => {
  it("label ringkas", () => {
    expect(labelRentang("2026-12-15", "2026-12-15")).toBe("15 Des 2026");
    expect(labelRentang("2026-12-09", "2026-12-15")).toBe("9 – 15 Des 2026");
    expect(labelRentang("2026-11-28", "2026-12-04")).toBe("28 Nov – 4 Des 2026");
    expect(labelRentang("2025-12-30", "2026-01-02")).toBe("30 Des 2025 – 2 Jan 2026");
  });

  it.each(PINTASAN)("pintasan $label dikenali kembali", (p) => {
    const r = rentangPintasan(p, HARI_INI);
    expect(pintasanCocok(r.dari, r.sampai, HARI_INI)).toBe(p);
  });

  it("kemarin & 7 hari", () => {
    expect(rentangPintasan(PINTASAN[1], HARI_INI)).toEqual({ dari: "2026-12-14", sampai: "2026-12-14" });
    expect(rentangPintasan(PINTASAN[2], HARI_INI)).toEqual({ dari: "2026-12-09", sampai: HARI_INI });
    expect(pintasanCocok("2026-12-01", "2026-12-03", HARI_INI)).toBeUndefined();
  });
});

describe("potongSorot", () => {
  it("menandai semua kecocokan tanpa mengubah teks", () => {
    const b = potongSorot("ANA SUSANA", "ana");
    expect(b.map((x) => x.s).join("")).toBe("ANA SUSANA");
    expect(b.filter((x) => x.cocok).map((x) => x.s)).toEqual(["ANA", "ANA"]);
  });
  it("kata kunci kosong / tidak cocok → satu bagian utuh", () => {
    expect(potongSorot("BUDI", " ")).toEqual([{ s: "BUDI", cocok: false }]);
    expect(potongSorot("BUDI", "x")).toEqual([{ s: "BUDI", cocok: false }]);
  });
});
