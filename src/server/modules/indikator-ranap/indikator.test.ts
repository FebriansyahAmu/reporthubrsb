import { describe, expect, it } from "vitest";
import { daftarIndikator, kelompokDariRl32, labelBedLain, nilaiTerhadapIdeal } from "./indikator.constants";
import {
  bulanDalam,
  hariPerawatanLeg,
  hariTempatTidur,
  hitungDasar,
  hitungNilai,
  hitungTotal,
  rataRataTerisi,
  susunIndikator,
  tempatTidurBulan,
  type SumberJumlahTt,
} from "./indikator.hitung";
import { bulanTtSchema, indikatorQuerySchema, simpanTempatTidurSchema } from "./indikator.schema";
import type { LegRanap, NilaiIndikator, RuangIndikator } from "./indikator.types";

const leg = (masuk: string, keluar: string | null, x: Partial<LegRanap> = {}): LegRanap => ({
  ruangan: "A",
  masuk,
  keluar,
  pindah: false,
  cara: keluar ? 1 : null,
  jam: null,
  bedRl32: true,
  ...x,
});
const SEP = { from: "2026-09-01", sampai: "2026-09-30" };
const tt = (x: Partial<SumberJumlahTt> = {}): SumberJumlahTt => ({ tetapan: [], sensus: new Map(), master: new Map(), ...x });
const tetap = (mulai: string, jumlah: number | null, ruanganId = "A") => ({ ruanganId, mulai, jumlah, keterangan: null, oleh: null, at: "" });

describe("hari perawatan", () => {
  it("sensus malam: tanggal keluar tidak dihitung", () => {
    expect(hariPerawatanLeg(leg("2026-09-05", "2026-09-08"), SEP.from, SEP.sampai, "sensus")).toBe(3);
    expect(hariPerawatanLeg(leg("2026-09-05", "2026-09-05"), SEP.from, SEP.sampai, "sensus")).toBe(0);
  });

  it("juknis: hari pulang ditambahkan, hari pindah ruang tidak", () => {
    expect(hariPerawatanLeg(leg("2026-09-05", "2026-09-08"), SEP.from, SEP.sampai, "juknis")).toBe(4);
    expect(hariPerawatanLeg(leg("2026-09-05", "2026-09-05"), SEP.from, SEP.sampai, "juknis")).toBe(1);
    expect(hariPerawatanLeg(leg("2026-09-05", "2026-09-08", { pindah: true }), SEP.from, SEP.sampai, "juknis")).toBe(3);
  });

  it("dipotong di batas periode dan dijumlah utuh antar bulan", () => {
    const l = leg("2026-08-30", "2026-10-02");
    const agu = hariPerawatanLeg(l, "2026-08-01", "2026-08-31", "sensus");
    const sep = hariPerawatanLeg(l, SEP.from, SEP.sampai, "sensus");
    const okt = hariPerawatanLeg(l, "2026-10-01", "2026-10-31", "sensus");
    expect([agu, sep, okt]).toEqual([2, 30, 1]);
    expect(hariPerawatanLeg(l, "2026-08-01", "2026-10-31", "sensus")).toBe(33);
  });

  it("masih dirawat dihitung sampai hari terakhir periode", () => {
    expect(hariPerawatanLeg(leg("2026-09-28", null), SEP.from, SEP.sampai, "sensus")).toBe(3);
    expect(hariPerawatanLeg(leg("2026-10-01", null), SEP.from, SEP.sampai, "sensus")).toBe(0);
  });
});

describe("dasar dan indikator", () => {
  it("contoh juknis: 1500 hari perawatan, 60 TT, 30 hari → BOR 83,33%", () => {
    const d = { ...hitungDasar([], 60 * 30, SEP, "sensus"), hariPerawatan: 1500 };
    expect(d.tempatTidur).toBe(60);
    expect(hitungNilai(d).bor).toBeCloseTo(83.33, 2);
  });

  it("angka September 2026: BOR, ALOS, BTO, TOI, NDR, GDR", () => {
    const n = hitungNilai({ ...hitungDasar([], 54 * 30, SEP, "sensus"), hariPerawatan: 727, lamaDirawat: 728, keluar: 199, mati: 4, matiLebih48: 1 });
    expect(n.bor).toBeCloseTo(44.88, 2);
    expect(n.alos).toBeCloseTo(3.66, 2);
    expect(n.bto).toBeCloseTo(3.69, 2);
    expect(n.toi).toBeCloseTo(4.49, 2);
    expect(n.ndr).toBeCloseTo(5.03, 2);
    expect(n.gdr).toBeCloseTo(20.1, 2);
  });

  it("pindah ruang bukan pasien keluar, tetapi lama dirawatnya ikut", () => {
    const d = hitungDasar([leg("2026-09-01", "2026-09-04", { pindah: true }), leg("2026-09-04", "2026-09-06", { ruangan: "B" })], 30, SEP, "sensus");
    expect(d).toMatchObject({ dipindahkan: 1, keluar: 1, lamaDirawat: 5, hariPerawatan: 5, dirawat: 2 });
  });

  it("kematian: cara 6 dan 7, NDR sejak jam ke-48", () => {
    const d = hitungDasar(
      [
        leg("2026-09-01", "2026-09-04", { cara: 6, jam: 48 }),
        leg("2026-09-01", "2026-09-02", { cara: 6, jam: 47 }),
        leg("2026-09-01", "2026-09-01", { cara: 7, jam: null }),
        leg("2026-09-01", "2026-09-02", { cara: 1, jam: 90 }),
      ],
      30,
      SEP,
      "sensus",
    );
    expect(d).toMatchObject({ keluar: 4, mati: 3, matiLebih48: 1 });
  });

  it("keluar di luar periode tidak dihitung keluar", () => {
    const d = hitungDasar([leg("2026-08-20", "2026-08-31"), leg("2026-09-29", "2026-10-01")], 30, SEP, "sensus");
    expect(d).toMatchObject({ dirawat: 1, keluar: 0, lamaDirawat: 0, hariPerawatan: 2 });
  });

  it("tanpa tempat tidur atau pasien keluar: tidak bisa dihitung, bukan nol", () => {
    expect(hitungNilai(hitungDasar([leg("2026-09-01", "2026-09-03")], 0, SEP, "sensus"))).toMatchObject({ bor: null, bto: null, toi: null, alos: 2 });
    expect(hitungNilai(hitungDasar([], 300, SEP, "sensus"))).toEqual({ bor: 0, alos: null, bto: 0, toi: null, ndr: null, gdr: null });
  });

  it("baris 77 hanya merata-ratakan nilai yang terisi", () => {
    const n = (x: Partial<NilaiIndikator>): NilaiIndikator => ({ bor: null, alos: null, bto: null, toi: null, ndr: null, gdr: null, ...x });
    expect(rataRataTerisi([n({ bor: 60, alos: 3 }), n({ bor: 40 }), n({})])).toMatchObject({ bor: 50, alos: 3, bto: null });
  });
});

describe("tempat tidur", () => {
  const sumber = tt({
    tetapan: [tetap("2026-03", 20), tetap("2026-06", null), tetap("2026-08", 24)],
    sensus: new Map([["A", new Map([["2026-02", 17]])]]),
    master: new Map([["A", 15]]),
  });

  it("urutan sumber: ditetapkan → alokasi SIMGOS → master", () => {
    expect(tempatTidurBulan(sumber, "A", "2026-01")).toEqual({ jumlah: 15, sumber: "master" });
    expect(tempatTidurBulan(sumber, "A", "2026-02")).toEqual({ jumlah: 17, sumber: "sensus-simgos" });
    expect(tempatTidurBulan(sumber, "A", "2026-05")).toEqual({ jumlah: 20, sumber: "tetapan" });
    expect(tempatTidurBulan(sumber, "A", "2026-07")).toEqual({ jumlah: 15, sumber: "master" });
    expect(tempatTidurBulan(sumber, "A", "2026-12")).toEqual({ jumlah: 24, sumber: "tetapan" });
    expect(tempatTidurBulan(sumber, "Z", "2026-12")).toEqual({ jumlah: 0, sumber: "master" });
  });

  it("nol yang ditetapkan tetap nol", () => {
    expect(tempatTidurBulan(tt({ tetapan: [tetap("2026-01", 0)], master: new Map([["A", 9]]) }), "A", "2026-02")).toEqual({ jumlah: 0, sumber: "tetapan" });
  });

  it("hari × TT mengikuti jumlah tiap bulan dan berhenti di hari terakhir", () => {
    expect(hariTempatTidur(sumber, "A", { from: "2026-02-01", sampai: "2026-03-10" })).toBe(17 * 28 + 20 * 10);
    expect(hariTempatTidur(sumber, "A", { from: "2026-02-01", sampai: "2026-01-31" })).toBe(0);
  });

  it("bulan dalam rentang melewati pergantian tahun", () => {
    expect(bulanDalam("2025-11-15", "2026-02-01")).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"]);
    expect(bulanDalam("2026-02-01", "2026-01-31")).toEqual([]);
  });

  it("bed di luar alokasi dikenali dari namanya", () => {
    expect(labelBedLain("BED 1")).toBeNull();
    expect(labelBedLain(null)).toBeNull();
    expect(labelBedLain("BOARDING BED 1")).toBe("boarding");
    expect(labelBedLain("TRANSIT 2")).toBe("transit");
  });
});

describe("susunan laporan", () => {
  const ruang: RuangIndikator[] = [
    { id: "A", nama: "Ruang A", aktif: true, kelompok: "non-intensif", tebakan: false },
    { id: "I", nama: "ICU", aktif: true, kelompok: "icu", tebakan: false },
    { id: "X", nama: "Kamar Operasi", aktif: true, kelompok: null, tebakan: false },
    { id: "L", nama: "Ruang lama", aktif: false, kelompok: "non-intensif", tebakan: true },
  ];
  const legs = [
    leg("2026-09-01", "2026-09-11"),
    leg("2026-09-02", "2026-09-04", { cara: null }),
    leg("2026-09-01", "2026-09-06", { ruangan: "I", bedRl32: false }),
    leg("2026-09-01", "2026-09-02", { ruangan: "X" }),
  ];
  const masukan = { legs, ruang, tt: tt({ master: new Map([["A", 2], ["X", 5]]) }), rentang: SEP, metode: "sensus" as const };

  it("kelompok, total, dan catatan data", () => {
    const h = susunIndikator(masukan);
    expect(h.kelompok.map((k) => k.dasar.hariPerawatan)).toEqual([12, 5, 0, 0, 0]);
    expect(h.kelompok[0].nilai.bor).toBeCloseTo(20, 5);
    expect(h.kelompok[1].nilai).toMatchObject({ bor: null, alos: 5 });
    expect(h.rataRata.alos).toBeCloseTo((6 + 5) / 2, 5);
    expect(h.total.dasar).toMatchObject({ hariPerawatan: 17, keluar: 3, tempatTidur: 2 });
    expect(h.ruangan.map((r) => r.id)).toEqual(["A", "I"]);
    expect(h.catatan).toEqual({ tanpaCaraPulang: 1, hariDiLuarRl32: 5, tanpaTempatTidur: ["ICU"], dikecualikan: ["Kamar Operasi"], tebakan: [] });
  });

  it("total satu tahun = jumlah total bulanannya", () => {
    const setahun = hitungTotal({ ...masukan, rentang: { from: "2026-01-01", sampai: "2026-12-31" } }).dasar;
    const bulanan = bulanDalam("2026-01-01", "2026-12-31").map((b) => {
      const akhir = new Date(Date.UTC(Number(b.slice(0, 4)), Number(b.slice(5, 7)), 0)).toISOString().slice(0, 10);
      return hitungTotal({ ...masukan, rentang: { from: `${b}-01`, sampai: akhir } }).dasar;
    });
    const jumlah = (k: "hariPerawatan" | "keluar" | "hariTempatTidur" | "lamaDirawat") => bulanan.reduce((n, d) => n + d[k], 0);
    for (const k of ["hariPerawatan", "keluar", "hariTempatTidur", "lamaDirawat"] as const) expect(jumlah(k)).toBe(setahun[k]);
  });
});

describe("nilai ideal dan pemetaan", () => {
  const info = (satuan: "bulan" | "tahun", key: string) => daftarIndikator(satuan).find((i) => i.key === key)!;

  it("batas inklusif, kecuali NDR yang harus di bawah 25", () => {
    expect([59.9, 60, 85, 85.1].map((n) => nilaiTerhadapIdeal(info("bulan", "bor"), n))).toEqual(["rendah", "ideal", "ideal", "tinggi"]);
    expect([24.9, 25].map((n) => nilaiTerhadapIdeal(info("bulan", "ndr"), n))).toEqual(["ideal", "tinggi"]);
    expect([45, 45.1].map((n) => nilaiTerhadapIdeal(info("bulan", "gdr"), n))).toEqual(["ideal", "tinggi"]);
  });

  it("BTO dinilai menurut panjang periode", () => {
    expect(nilaiTerhadapIdeal(info("bulan", "bto"), 3.7)).toBe("ideal");
    expect(nilaiTerhadapIdeal(info("tahun", "bto"), 3.7)).toBe("rendah");
  });

  it("jenis pelayanan RL 3.2 → kelompok RL 3.1", () => {
    expect([1, 27, 28, 29, 30, 31, 32].map(kelompokDariRl32)).toEqual(["non-intensif", "icu", "intensif-lain", "intensif-lain", "intensif-lain", "nicu", "picu"]);
  });
});

describe("validasi", () => {
  it("query: nilai bawaan dan penolakan", () => {
    expect(indikatorQuerySchema.parse({ tahun: "2026" })).toEqual({ tahun: 2026, hp: "sensus" });
    expect(indikatorQuerySchema.parse({ tahun: "2026", bulan: "9", hp: "juknis" })).toEqual({ tahun: 2026, bulan: 9, hp: "juknis" });
    for (const q of [{}, { tahun: "2022" }, { tahun: "2026", bulan: "13" }, { tahun: "2026", hp: "x" }]) expect(indikatorQuerySchema.safeParse(q).success).toBe(false);
    expect(bulanTtSchema.safeParse({ bulan: "2026-13" }).success).toBe(false);
  });

  it("simpan tempat tidur", () => {
    const p = (jumlah: number | null, ruanganId = "104030103") => ({ ruanganId, jumlah });
    const ok = (x: object) => simpanTempatTidurSchema.safeParse({ mulai: "2026-01", ...x }).success;
    expect(ok({ perubahan: [p(12), p(null, "104030104")] })).toBe(true);
    expect(ok({ perubahan: [] })).toBe(false);
    expect(ok({ perubahan: [p(1), p(2)] })).toBe(false);
    for (const n of [-1, 501, 1.5]) expect(ok({ perubahan: [p(n)] })).toBe(false);
    expect(ok({ perubahan: [p(1)], lain: 1 })).toBe(false);
    expect(ok({ perubahan: [p(1)], keterangan: "x".repeat(192) })).toBe(false);
  });
});
