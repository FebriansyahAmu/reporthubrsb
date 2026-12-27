import { describe, expect, it } from "vitest";
import { BUTIR_RL319, saranPenjamin } from "./rl319.constants";
import { catatanRl319, metaRl319 } from "./rl319.dokumen";
import { barisTanpaSumber, belumDipetakan, petaEfektif, susunFormulir, susunRl319, type MasukanRl319 } from "./rl319.hitung";
import { rl319QuerySchema, simpanPemetaanRl319Schema } from "./rl319.schema";
import type { AgregatInap, AgregatJalan, Rl319Result } from "./rl319.types";

const UMUM = { id: 1, nama: "Tanpa Asuransi / Umum", aktif: true };
const BPJS = { id: 2, nama: "BPJS / JKN", aktif: true };

const jalan = (x: Partial<AgregatJalan>): AgregatJalan => ({
  penjamin: 1,
  ruangan: "P1",
  nama: "KLINIK INTERNA",
  jenis: 1,
  bulan: "2026-01",
  lanjut: false,
  n: 1,
  lab: 0,
  rad: 0,
  ganda: 0,
  ...x,
});
const inap = (x: Partial<AgregatInap>): AgregatInap => ({ penjamin: 2, ruangan: "R1", nama: "INTERNA KELAS 3", bulan: "2026-01", keluar: 1, lama: 3, ganda: 0, ...x });
const susun = (x: Partial<MasukanRl319> = {}) => susunRl319({ from: "2026-01-01", to: "2026-03-31", master: [UMUM, BPJS], peta: new Map(), jalan: [], inap: [], ...x });
const baris = (r: ReturnType<typeof susun>, kode: string) => r.baris.find((b) => b.kode === kode)!.nilai;
const hasil = (x: Partial<MasukanRl319> = {}, y: Partial<Rl319Result> = {}): Rl319Result => ({
  periode: { from: "2026-01-01", to: "2026-03-31", berjalan: false },
  judulPeriode: "Triwulan I 2026",
  satuan: "Triwulan",
  instansi: null,
  petaSiap: true,
  updatedAt: "",
  ...susun(x),
  ...y,
});

describe("saran baris dari nama cara bayar", () => {
  it.each([
    ["Tanpa Asuransi / Umum", 1],
    ["BPJS / JKN", 2],
    ["KIS (Kartu Indonesia Sehat)", 2],
    ["BPJS Ketenagakerjaan", 4],
    ["Jasa Raharja", 4],
    ["JAMKESDA Boltim", 3],
    ["Asuransi Swasta", 5],
    ["Kartu Sehat", 7],
    ["SKTM", 8],
    ["Perusahaan Rekanan", null],
  ])("%s → %s", (nama, id) => expect(saranPenjamin(9, nama)).toBe(id));

  it("tanpa cara bayar tidak ditebak", () => expect(saranPenjamin(0, "Umum")).toBeNull());
});

describe("pemetaan yang berlaku", () => {
  it("tetapan petugas mengalahkan bawaan", () => {
    expect(petaEfektif(2, BPJS.nama, new Map())).toMatchObject({ status: "bawaan", rlId: 2 });
    expect(petaEfektif(2, BPJS.nama, new Map([[2, 3]]))).toMatchObject({ status: "terpetakan", rlId: 3 });
    expect(petaEfektif(2, BPJS.nama, new Map([[2, null]]))).toMatchObject({ status: "dikecualikan", rlId: null });
  });

  it("baris yang tidak ada lagi kembali ke bawaan", () => expect(petaEfektif(2, BPJS.nama, new Map([[2, 77]]))).toMatchObject({ status: "bawaan", rlId: 2 }));
});

describe("susun formulir", () => {
  it("rawat jalan = laboratorium + radiologi + lain-lain menurut ruang tujuan", () => {
    const r = susun({
      jalan: [
        jalan({ n: 10 }),
        jalan({ n: 4, ruangan: "L", nama: "LABORATORIUM", jenis: 4 }),
        jalan({ n: 3, ruangan: "X", nama: "RADIOLOGI", jenis: 5 }),
        jalan({ n: 2, ruangan: "H", nama: "HEMODIALISA", jenis: 7 }),
        jalan({ n: 5, ruangan: "G", nama: "NON BEDAH", jenis: 2, penjamin: 2 }),
      ],
    });
    expect(baris(r, "1")).toEqual({ keluar: 0, lama: 0, rj: 19, lab: 4, rad: 3, lain: 12 });
    expect(baris(r, "2.1")).toEqual({ keluar: 0, lama: 0, rj: 5, lab: 0, rad: 0, lain: 5 });
    expect(r.total).toEqual({ keluar: 0, lama: 0, rj: 24, lab: 4, rad: 3, lain: 17 });
  });

  it("IGD yang lanjut rawat inap tidak dihitung; poliklinik yang lanjut tetap dihitung dan disebutkan", () => {
    const r = susun({ jalan: [jalan({ jenis: 2, ruangan: "G", lanjut: true, n: 7, lab: 5 }), jalan({ jenis: 2, ruangan: "G", n: 3 }), jalan({ lanjut: true, n: 2 })] });
    expect(r.total.rj).toBe(5);
    expect(r.catatan).toMatchObject({ igdLanjut: 7, poliLanjut: 2, labRujukan: 0 });
  });

  it("pasien rawat inap dan lama dirawat; unit dan bulan berjumlah sama dengan total", () => {
    const r = susun({
      jalan: [jalan({ n: 6 }), jalan({ n: 4, bulan: "2026-03", penjamin: 2 })],
      inap: [inap({ keluar: 2, lama: 9 }), inap({ keluar: 1, lama: 0, bulan: "2026-02", penjamin: 1, ruangan: "R2", nama: "ICU" })],
    });
    expect(baris(r, "2.1")).toMatchObject({ keluar: 2, lama: 9, rj: 4 });
    expect(baris(r, "1")).toMatchObject({ keluar: 1, lama: 0, rj: 6 });
    for (const bagian of [r.baris, r.unit, r.perBulan]) {
      for (const k of ["keluar", "lama", "rj", "lain"] as const) expect(bagian.reduce((n, b) => n + b.nilai[k], 0)).toBe(r.total[k]);
    }
    expect(r.perBulan.map((b) => b.bulan)).toEqual(["2026-01", "2026-02", "2026-03"]);
    expect(r.unit.map((u) => u.layanan)).toEqual(["Rawat Inap", "Rawat Inap", "Rawat Jalan"]);
  });

  it("cara bayar tidak tercatat tidak hilang diam-diam: di luar total dan diperingatkan sampai dipetakan", () => {
    const data = { jalan: [jalan({ n: 5 }), jalan({ penjamin: 0, n: 2 })] };
    const r = susun(data);
    expect(r.total.rj).toBe(5);
    expect(belumDipetakan(r)).toMatchObject([{ id: 0, nilai: { rj: 2 } }]);
    expect(metaRl319(hasil(data), { oleh: "Uji", waktu: "" }).some((t) => t.startsWith("PERHATIAN") && t.includes("2 rawat jalan"))).toBe(true);

    const s = susun({ ...data, peta: new Map([[0, 1]]) });
    expect(s.total.rj).toBe(7);
    expect(belumDipetakan(s)).toEqual([]);
  });

  it("yang tidak dilaporkan keluar dari total dan disebutkan", () => {
    const x = { jalan: [jalan({ n: 5 }), jalan({ penjamin: 2, n: 4, ganda: 1 })], peta: new Map([[2, null]]) };
    expect(susun(x).total.rj).toBe(5);
    expect(susun(x).catatan.ganda).toBe(0);
    expect(catatanRl319(hasil(x)).join(" ")).toContain("Tidak dilaporkan menurut pemetaan: BPJS / JKN (4 rawat jalan, 0 rawat inap)");
  });

  it("formulir memuat 9 butir dan judul 2 & 4 sebelum anaknya", () => {
    expect(susunFormulir(susun().baris).map((b) => b.kode)).toEqual(["1", "2", "2.1", "2.2", "2.3", "2.4", "3", "4", "4.1", "4.2", "4.3"]);
    expect(barisTanpaSumber(susun()).map((b) => b.kode)).toEqual(BUTIR_RL319.map((b) => b.kode).filter((k) => k !== "1" && k !== "2.1"));
  });
});

describe("schema", () => {
  it("periode setahun diterima, lebih dari 366 hari ditolak", () => {
    expect(rl319QuerySchema.safeParse({ from: "2026-01-01", to: "2026-12-31" }).success).toBe(true);
    expect(rl319QuerySchema.safeParse({ from: "2025-01-01", to: "2026-12-31" }).success).toBe(false);
  });

  it("pemetaan: baris harus ada, cara bayar tidak ganda", () => {
    const cek = (perubahan: unknown) => simpanPemetaanRl319Schema.safeParse({ perubahan }).success;
    expect(cek([{ penjaminId: 0, tujuan: 1 }, { penjaminId: 2, tujuan: "kecualikan" }])).toBe(true);
    expect(cek([{ penjaminId: 2, tujuan: 10 }])).toBe(false);
    expect(cek([{ penjaminId: 2, tujuan: 1 }, { penjaminId: 2, tujuan: 2 }])).toBe(false);
    expect(cek([{ penjaminId: -1, tujuan: 1 }])).toBe(false);
    expect(cek([])).toBe(false);
  });
});
