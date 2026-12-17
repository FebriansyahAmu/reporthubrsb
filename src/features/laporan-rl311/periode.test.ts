import { describe, expect, it } from "vitest";
import { bisaGeser, gantiModeRl311, geserRl311, pilihanAwalRl311, rentangRl311 } from "./periode";

const KINI = "2026-12-17";

describe("periode RL 3.11", () => {
  it("bawaan = tahun lalu penuh", () => {
    const p = pilihanAwalRl311(KINI);
    expect(p).toMatchObject({ mode: "tahun", tahun: 2025 });
    expect(rentangRl311(p)).toEqual({ from: "2025-01-01", to: "2025-12-31" });
  });
  it("Januari: bulan lalu = Desember, tahun lalu", () => {
    expect(pilihanAwalRl311("2027-01-05")).toEqual({ mode: "tahun", tahun: 2026, bulan: 12 });
  });
  it("geser tahun dibatasi 2023 s.d. tahun berjalan", () => {
    const p = { mode: "tahun" as const, tahun: 2026, bulan: 11 };
    expect(bisaGeser(p, 1, KINI)).toBe(false);
    expect(geserRl311(p, -1, KINI).tahun).toBe(2025);
    expect(bisaGeser({ ...p, tahun: 2023 }, -1, KINI)).toBe(false);
  });
  it("geser bulan lintas tahun, tidak melewati bulan berjalan", () => {
    expect(geserRl311({ mode: "bulan", tahun: 2026, bulan: 1 }, -1, KINI)).toMatchObject({ tahun: 2025, bulan: 12 });
    expect(bisaGeser({ mode: "bulan", tahun: 2026, bulan: 12 }, 1, KINI)).toBe(false);
    expect(geserRl311({ mode: "bulan", tahun: 2026, bulan: 12 }, 1, KINI)).toMatchObject({ tahun: 2026, bulan: 12 });
    expect(geserRl311({ mode: "bulan", tahun: 2023, bulan: 1 }, -1, KINI)).toMatchObject({ tahun: 2023, bulan: 1 });
    expect(rentangRl311({ mode: "bulan", tahun: 2024, bulan: 2 })).toEqual({ from: "2024-02-01", to: "2024-02-29" });
  });
  it("ganti mode mempertahankan tahun", () => {
    expect(gantiModeRl311({ mode: "tahun", tahun: 2024, bulan: 11 }, "bulan", KINI)).toEqual({ mode: "bulan", tahun: 2024, bulan: 11 });
    expect(gantiModeRl311({ mode: "bulan", tahun: 2025, bulan: 3 }, "tahun", KINI)).toMatchObject({ mode: "tahun", tahun: 2025 });
  });
});
