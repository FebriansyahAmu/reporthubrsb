import { describe, expect, it } from "vitest";
import { jejakBed, jenisBed } from "./bed";

const baris = (o: Partial<Parameters<typeof jejakBed>[0][number]> = {}) => ({
  NOPEN: "1001",
  RUANG: "PERAWATAN INTERNA KELAS 3",
  KAMAR: "INTERNA PRIA",
  BED: "BED 1",
  BED_ID: 1 as number | null,
  MASUK: "2026-12-01T08:00:00",
  ...o,
});

describe("jenisBed", () => {
  it.each([
    ["BOARDING BED 1", "boarding"],
    ["BED BOARDING 2", "boarding"],
    ["Boarding Bed 5", "boarding"],
    ["BOARDING ISOL 1", "boarding"],
    ["TITIP IGD 2", "titip"],
    ["EXTRA BED 1", "ekstra"],
    ["BED 1", "ranap"],
    ["BAD 5", "ranap"],
    ["VIP 1", "ranap"],
  ])("%s → %s", (nama, jenis) => expect(jenisBed(nama)).toBe(jenis));
});

describe("jejakBed", () => {
  it("boarding lalu bed rawat inap: urutan & waktu pindah dipertahankan", () => {
    const j = jejakBed([
      baris({ BED: "BOARDING  BED 1 ", BED_ID: 9 }),
      baris({ BED: "BED 4", BED_ID: 4, MASUK: "2026-12-02T10:30:00" }),
    ]).get("1001");
    expect(j?.map((b) => [b.nama, b.jenis, b.masuk])).toEqual([
      ["BOARDING BED 1", "boarding", "2026-12-01T08:00:00"],
      ["BED 4", "ranap", "2026-12-02T10:30:00"],
    ]);
  });

  it("leg berurutan di bed yang sama digabung; nama sama beda kelas tetap dipisah", () => {
    const j = jejakBed([
      baris(),
      baris({ MASUK: "2026-12-02T08:00:00" }),
      baris({ BED_ID: 2, RUANG: "PERAWATAN INTERNA KELAS 1", MASUK: "2026-12-03T08:00:00" }),
    ]).get("1001");
    expect(j?.map((b) => [b.ruang, b.masuk])).toEqual([
      ["PERAWATAN INTERNA KELAS 3", "2026-12-01T08:00:00"],
      ["PERAWATAN INTERNA KELAS 1", "2026-12-03T08:00:00"],
    ]);
  });

  it("bed tidak tercatat → nama null; episode tidak tercampur", () => {
    const p = jejakBed([baris({ BED: null, KAMAR: null, BED_ID: null }), baris({ NOPEN: "1002" })]);
    expect(p.get("1001")).toMatchObject([{ nama: null, kamar: null }]);
    expect(p.get("1002")).toHaveLength(1);
    expect(p.get("1003")).toBeUndefined();
  });
});
