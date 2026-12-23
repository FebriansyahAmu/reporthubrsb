import { describe, expect, it } from "vitest";
import { rataHarian } from "./pengunjung.harian";

const dasar = { total: 90, from: "2026-11-01", to: "2026-11-30", hariBuka: 25, hariIni: "2026-12-23" };

describe("rataHarian (kunjungan per hari)", () => {
  it("rawat jalan dibagi hari buka", () => {
    expect(rataHarian({ ...dasar, jenis: 1 })).toEqual({ nilai: 3.6, hari: 25, dasar: "buka" });
  });

  it("IGD dan rawat inap dibagi hari kalender, hari buka diabaikan", () => {
    for (const jenis of [2, 3] as const) expect(rataHarian({ ...dasar, jenis })).toEqual({ nilai: 3, hari: 30, dasar: "kalender" });
  });

  it("periode berjalan dibagi sampai hari ini saja", () => {
    expect(rataHarian({ ...dasar, jenis: 2, total: 46, from: "2026-12-01", to: "2026-12-31" })).toEqual({ nilai: 2, hari: 23, dasar: "kalender" });
  });

  it("satu hari, dan lintas bulan serta tahun kabisat", () => {
    expect(rataHarian({ ...dasar, jenis: 2, total: 7, from: "2026-12-23", to: "2026-12-23" })).toMatchObject({ nilai: 7, hari: 1 });
    expect(rataHarian({ ...dasar, jenis: 2, total: 31, from: "2024-02-28", to: "2024-03-01" })).toMatchObject({ nilai: 10.33, hari: 3 });
  });

  it("tanpa kunjungan tetap 0; tanpa hari pembagi tidak bisa dihitung", () => {
    expect(rataHarian({ ...dasar, jenis: 2, total: 0 }).nilai).toBe(0);
    expect(rataHarian({ ...dasar, jenis: 1, total: 0, hariBuka: 0 })).toEqual({ nilai: null, hari: 0, dasar: "buka" });
    expect(rataHarian({ ...dasar, jenis: 2, total: 0, from: "2027-01-01", to: "2027-01-31" })).toEqual({ nilai: null, hari: 0, dasar: "kalender" });
  });
});
