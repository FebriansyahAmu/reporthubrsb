import { describe, expect, it } from "vitest";
import { asalResep, jam, rentangTgl, tgl } from "./tampilan";

describe("teks tabel PPRA", () => {
  it("tanggal dan jam apa adanya", () => {
    expect(tgl("2026-11-03 00:05")).toBe("3 Nov 2026");
    expect(jam("2026-11-03 00:05")).toBe("00.05");
  });
  it.each([
    ["2026-11-01 10:00", "2026-11-08 12:00", "1 – 8 Nov 2026"],
    ["2026-10-28 10:00", "2026-11-03 12:00", "28 Okt – 3 Nov 2026"],
    ["2025-12-30 10:00", "2026-01-02 12:00", "30 Des 2025 – 2 Jan 2026"],
    ["2026-11-01 01:00", "2026-11-01 20:00", "1 Nov 2026"],
  ])("%s sampai %s", (a, b, h) => expect(rentangTgl(a, b)).toBe(h));
  it("layanan tidak diulang", () => {
    expect(asalResep({ layanan: "igd", ruangan: "IGD" })).toBe("IGD");
    expect(asalResep({ layanan: "ri", ruangan: "Ruang Interna" })).toBe("Rawat inap, Ruang Interna");
    expect(asalResep({ layanan: null, ruangan: "" })).toBe("Lainnya");
  });
});
