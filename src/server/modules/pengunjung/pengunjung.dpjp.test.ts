import { describe, expect, it } from "vitest";
import { bagi, mapDpjp } from "./pengunjung.dpjp";
import type { DpjpStatRow } from "./pengunjung.dal";

describe("bagi (pembagian aman, 2 desimal)", () => {
  it("membulatkan ke 2 desimal", () => {
    expect(bagi(7, 4)).toBe(1.75);
    expect(bagi(10, 3)).toBe(3.33);
    expect(bagi(5, 3)).toBe(1.67);
  });
  it("penyebut 0 → 0 (tanpa Infinity/NaN)", () => {
    expect(bagi(9, 0)).toBe(0);
    expect(bagi(0, 0)).toBe(0);
  });
  it("menghormati jumlah desimal", () => {
    expect(bagi(1, 3, 1)).toBe(0.3);
    expect(bagi(200, 3, 1)).toBe(66.7);
  });
});

describe("mapDpjp (statistik per DPJP)", () => {
  const row = (o: Partial<DpjpStatRow>): DpjpStatRow => ({
    nip: "198001012010011001",
    dokter: "dr. Budi",
    kunjungan: 30,
    pasien: 20,
    baru: 6,
    hari: 12,
    ...o,
  });

  it("menghitung rata-rata per pasien & per hari serta persentase", () => {
    const d = mapDpjp(row({ kunjungan: 30, pasien: 20, hari: 12 }), 120);
    expect(d.kunjungan).toBe(30);
    expect(d.pasien).toBe(20);
    expect(d.perPasien).toBe(1.5); // 30 / 20
    expect(d.perHari).toBe(2.5); // 30 / 12
    expect(d.pctKunjungan).toBe(25); // 30 / 120 * 100 (1 desimal)
  });

  it("menerima BIGINT dari driver & tidak error saat pasien/hari 0", () => {
    const d = mapDpjp(row({ kunjungan: BigInt(3), pasien: 0, hari: 0 }), 0);
    expect(d.kunjungan).toBe(3);
    expect(d.perPasien).toBe(0);
    expect(d.perHari).toBe(0);
    expect(d.pctKunjungan).toBe(0);
  });

  it("DPJP null → label 'Tanpa DPJP' dan nip dipertahankan null", () => {
    const d = mapDpjp(row({ nip: null, dokter: null }), 10);
    expect(d.nip).toBeNull();
    expect(d.dokter).toBe("Tanpa DPJP");
  });

  it("memangkas spasi nama dokter", () => {
    expect(mapDpjp(row({ dokter: "  dr. Sari  " }), 10).dokter).toBe("dr. Sari");
  });
});
