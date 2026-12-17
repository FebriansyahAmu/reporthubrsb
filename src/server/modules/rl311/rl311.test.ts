import { describe, expect, it } from "vitest";
import { BUTIR_RL311, saranDiagnosa, saranTindakan } from "./rl311.constants";
import { daftarBulan, kunciPeta, petaEfektif, susunRl311 } from "./rl311.hitung";
import { simpanPemetaanRl311Schema } from "./rl311.schema";
import type { TindakanMaster } from "./rl311.types";

describe("saran pemetaan tindakan (nama master.tindakan SIMGOS)", () => {
  it.each([
    ["Tambalan Sinar   : a. Komposit Kecil (kls 3, kls V) (RS)", 16, 1],
    ["Tambalan Sinar   : c. Komposit Besar (kls 2,4,6)", 0, 1],
    ["b. Komposit Sedang (kls 1)", 16, 1],
    ["Tumpatan GIC", 16, 1],
    ["Pulp Caping ( Sementara)", 16, 3],
    ["PULPA", 1, 3],
    ["Pencabutan Gigi Tetap ( Gigi Anterior ) (RS)", 0, 4],
    ["Pencabutan Gigi Tetap dengan Komplikasi ( Gigi Posterior )", 16, 4],
    ["CABUT GIGI PERMANEN", 2, 4],
    ["Pencabutan Gigi sulung dengan Lokal Anastesi (RS)", 16, 5],
    ["Pencabutan Gigi Sulung dengan Topical Anastesi (RS)", 16, 5],
    ["Pembersihan Karang Gigi / Rahang (RS)", 16, 8],
    ["PERIDENTAL (SCALLING)", 1, 8],
    ["Protesa Full Denture (RS)", 0, 9],
    ["Protesa 1 Gigi (RS)", 0, 10],
    ["INSISI ABSES (RS)", 2, 14],
    ["Alveolektomi / Regio", 16, 14],
  ])("%s → baris %i", (nama, jenis, rl) => expect(saranTindakan(nama, jenis)).toBe(rl));

  it("bukan kegiatan gigi → abaikan; implan KB dan kateter tidak tertukar", () => {
    expect(saranTindakan("PELAYANAN KLINIK GIGI (RS)", 0)).toBe("abaikan");
    expect(saranTindakan("PELAYANAN LOKET REKAM MEDIS & SIM-RS (RS)", 0)).toBe("abaikan");
    expect(saranTindakan("Konsul Dokter Gigi/Umum", 3)).toBe("abaikan");
    expect(saranTindakan("PASANG IMPLANT (RS)", 21)).toBe("abaikan");
    expect(saranTindakan("PASANG/CABUT KATETER (RS)", 14)).toBe("abaikan");
    expect(saranTindakan("Implan Gigi Titanium", 16)).toBe(15);
  });

  it("tindakan kedokteran gigi tanpa aturan = belum dipetakan", () => {
    expect(saranTindakan("Fissure Sealent (RS)", 16)).toBeNull();
  });
});

describe("saran pemetaan diagnosa (awalan ICD-10)", () => {
  it.each([
    ["K04.7", 7],
    ["K04.6", 7],
    ["K05.21", 7],
    ["K12.2", 7],
    ["K05.30", 6],
    ["K05.1", 6],
    ["K06.0", 6],
    ["K12.19", 16],
    ["K10.3", 16],
    ["B37.0", 16],
  ])("%s → baris %i", (kode, rl) => expect(saranDiagnosa(kode)).toBe(rl));

  it("pulpitis, karies, impaksi, dan diagnosa umum tidak punya baris", () => {
    for (const k of ["K04.0", "K04.1", "K02.1", "K01.1", "K00.6", "I10", "R51"]) expect(saranDiagnosa(k)).toBeNull();
  });
});

describe("petaEfektif", () => {
  const kosong = new Map<string, number | null>();
  it("pilihan petugas mengalahkan saran; null = dikecualikan; baris tak dikenal = dikecualikan", () => {
    expect(petaEfektif("tindakan", "10113", "Pencabutan Gigi Tetap dengan Komplikasi", 16, new Map([[kunciPeta("tindakan", "10113"), 14]]))).toEqual({
      rlId: 14,
      status: "terpetakan",
      saran: 4,
    });
    expect(petaEfektif("diagnosa", "K04.7", "x", -1, new Map([[kunciPeta("diagnosa", "K04.7"), null]])).status).toBe("dikecualikan");
    expect(petaEfektif("tindakan", "1", "x", 16, new Map([[kunciPeta("tindakan", "1"), 99]])).status).toBe("dikecualikan");
  });
  it("tanpa pilihan: saran, abaikan (bawaan, tak dilaporkan), atau belum", () => {
    expect(petaEfektif("tindakan", "10145", "Pulp Caping", 16, kosong)).toMatchObject({ rlId: 3, status: "bawaan" });
    expect(petaEfektif("tindakan", "10197", "PELAYANAN KLINIK GIGI (RS)", 0, kosong)).toMatchObject({ rlId: null, status: "bawaan" });
    expect(petaEfektif("tindakan", "10161", "Fissure Sealent (RS)", 16, kosong)).toMatchObject({ rlId: null, status: "belum" });
    expect(petaEfektif("diagnosa", "K04.1", "Necrosis of pulp", -1, kosong)).toMatchObject({ rlId: null, status: "bawaan" });
  });
});

describe("daftarBulan", () => {
  it("setahun = 12 bulan; sebulan = 1; lintas tahun", () => {
    expect(daftarBulan("2026-01-01", "2026-12-31")).toHaveLength(12);
    expect(daftarBulan("2026-03-01", "2026-03-31")).toEqual(["2026-03"]);
    expect(daftarBulan("2025-11-15", "2026-02-02")).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"]);
  });
});

describe("susunRl311", () => {
  const master: TindakanMaster[] = [
    { id: 10113, nama: "Pencabutan Gigi Tetap dengan Komplikasi ( Gigi Posterior )", jenis: 16, aktif: true },
    { id: 10096, nama: "INSISI ABSES (RS)", jenis: 2, aktif: true },
    { id: 10197, nama: "PELAYANAN KLINIK GIGI (RS)", jenis: 0, aktif: true },
    { id: 10161, nama: "Fissure Sealent (RS)", jenis: 16, aktif: true },
    { id: 10089, nama: "Pencabutan Gigi sulung dengan Lokal Anastesi (RS)", jenis: 16, aktif: true },
  ];
  const dasar = {
    from: "2026-01-01",
    to: "2026-12-31",
    master,
    namaIcd: new Map([["K04.7", "Periapical abscess without sinus"], ["K05.30", "Chronic periodontitis"], ["K05.1", "Chronic gingivitis"]]),
    peta: new Map<string, number | null>(),
    kunjungan: 4,
  };
  const r = susunRl311({
    ...dasar,
    tindakan: [
      { nopen: "A", tindakan: 10113, bulan: "2026-01" },
      { nopen: "A", tindakan: 10113, bulan: "2026-01" },
      { nopen: "A", tindakan: 10197, bulan: "2026-01" },
      { nopen: "B", tindakan: 10096, bulan: "2026-02" },
      { nopen: "C", tindakan: 10161, bulan: "2026-03" },
    ],
    diagnosa: [
      { nopen: "A", kode: "K04.7", bulan: "2026-01" },
      { nopen: "B", kode: "K04.7", bulan: "2026-02" },
      { nopen: "D", kode: "K05.30", bulan: "2026-04" },
      { nopen: "D", kode: "K05.1", bulan: "2026-04" },
    ],
    luar: new Map([[10089, 2]]),
  });
  const baris = (id: number) => r.baris.find((b) => b.id === id)!;

  it("satu baris tindakan = satu kegiatan; karcis/konsultasi tidak dihitung", () => {
    expect(baris(4)).toMatchObject({ jumlah: 2, dariTindakan: 2, dariDiagnosa: 0 });
    expect(baris(14).jumlah).toBe(1);
    expect(r.baris).toHaveLength(BUTIR_RL311.length);
  });

  it("abses yang ditangani insisi (Bedah Mulut) tidak dihitung lagi di Pengobatan Abses", () => {
    expect(baris(7).jumlah).toBe(1);
    expect(r.diagnosa.find((d) => d.kode === "K04.7")).toMatchObject({ n: 2, gugur: 1, rlId: 7 });
  });

  it("satu kunjungan dihitung sekali per baris walau dua kodenya sama-sama periodontal", () => {
    expect(baris(6)).toMatchObject({ jumlah: 1, dariDiagnosa: 1 });
    expect(baris(6).sumber).toHaveLength(1);
  });

  it("per bulan, total, dan tindakan gigi yang belum dipetakan", () => {
    expect(baris(4).perBulan.slice(0, 3)).toEqual([2, 0, 0]);
    expect(r.total).toBe(5);
    expect(r.totalPerBulan.reduce((a, b) => a + b, 0)).toBe(r.total);
    expect(r.tindakan.find((t) => t.kode === "10161")).toMatchObject({ status: "belum", n: 1, rlId: null });
  });

  it("tindakan gigi di ruang lain hanya keterangan", () => {
    expect(r.luar).toBe(2);
    expect(r.tindakan.find((t) => t.kode === "10089")).toMatchObject({ n: 0, luar: 2, rlId: 5 });
    expect(baris(5).jumlah).toBe(0);
  });

  it("pilihan petugas mengubah baris dan bisa mengecualikan diagnosa", () => {
    const r2 = susunRl311({
      ...dasar,
      peta: new Map<string, number | null>([[kunciPeta("tindakan", "10113"), 14], [kunciPeta("diagnosa", "K05.30"), null]]),
      tindakan: [{ nopen: "A", tindakan: 10113, bulan: "2026-01" }],
      diagnosa: [{ nopen: "D", kode: "K05.30", bulan: "2026-04" }],
      luar: new Map(),
    });
    expect(r2.baris.find((b) => b.id === 14)!.jumlah).toBe(1);
    expect(r2.baris.find((b) => b.id === 4)!.jumlah).toBe(0);
    expect(r2.baris.find((b) => b.id === 6)!.jumlah).toBe(0);
  });
});

describe("skema simpan pemetaan", () => {
  it("menerima tindakan & diagnosa; menolak kode/baris tak sah dan kode ganda", () => {
    expect(simpanPemetaanRl311Schema.safeParse({ perubahan: [{ sumber: "tindakan", kode: "10113", tujuan: 14 }, { sumber: "diagnosa", kode: "k05.30", tujuan: "kecualikan" }] }).success).toBe(true);
    expect(simpanPemetaanRl311Schema.safeParse({ perubahan: [{ sumber: "tindakan", kode: "abc", tujuan: 1 }] }).success).toBe(false);
    expect(simpanPemetaanRl311Schema.safeParse({ perubahan: [{ sumber: "diagnosa", kode: "K04.7'--", tujuan: 1 }] }).success).toBe(false);
    expect(simpanPemetaanRl311Schema.safeParse({ perubahan: [{ sumber: "tindakan", kode: "1", tujuan: 17 }] }).success).toBe(false);
    expect(simpanPemetaanRl311Schema.safeParse({ perubahan: [{ sumber: "tindakan", kode: "1", tujuan: 1 }, { sumber: "tindakan", kode: "1", tujuan: 2 }] }).success).toBe(false);
  });
});
