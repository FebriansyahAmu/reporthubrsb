import { describe, expect, it } from "vitest";
import { batasKlik, pintasanAktif, rentangTerakhir, susunRentang } from "./rentang";

const HARI_INI = "2026-12-29";
const AWAL = "2023-01-01";

describe("rentang hari dinas", () => {
  it("rentang terakhir inklusif dan melewati batas bulan", () => {
    expect(rentangTerakhir(30, HARI_INI)).toEqual({ from: "2026-11-30", to: HARI_INI });
    expect(rentangTerakhir(1, HARI_INI)).toEqual({ from: HARI_INI, to: HARI_INI });
  });

  it("pintasan aktif hanya bila panjang dan akhirnya sama", () => {
    const p = [7, 14, 30];
    expect(pintasanAktif(rentangTerakhir(14, HARI_INI), p, HARI_INI)).toBe(14);
    expect(pintasanAktif({ from: "2026-12-22", to: "2026-12-28" }, p, HARI_INI)).toBeUndefined();
    expect(pintasanAktif({ from: "2026-12-20", to: HARI_INI }, p, HARI_INI)).toBeUndefined();
  });

  it("dua klik boleh terbalik atau di tanggal yang sama", () => {
    expect(susunRentang("2026-12-10", "2026-12-03")).toEqual({ from: "2026-12-03", to: "2026-12-10" });
    expect(susunRentang("2026-12-03", "2026-12-03")).toEqual({ from: "2026-12-03", to: "2026-12-03" });
  });
});

describe("batas tanggal yang bisa diklik", () => {
  it("klik pertama: dari awal data sampai hari ini", () => {
    expect(batasKlik(null, AWAL, HARI_INI, 31)).toEqual({ min: AWAL, maks: HARI_INI });
  });

  it("klik kedua: paling lama 31 hari ke dua arah", () => {
    expect(batasKlik("2026-10-15", AWAL, HARI_INI, 31)).toEqual({ min: "2026-09-15", maks: "2026-11-14" });
  });

  it("tidak melewati hari ini maupun awal data", () => {
    expect(batasKlik("2026-12-20", AWAL, HARI_INI, 31).maks).toBe(HARI_INI);
    expect(batasKlik("2023-01-05", AWAL, HARI_INI, 31).min).toBe(AWAL);
  });
});
