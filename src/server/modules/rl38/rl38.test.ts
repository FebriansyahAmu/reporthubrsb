import { describe, expect, it, vi } from "vitest";
import { bacaHasil, bacaHasilTeks, bacaTiter, BARIS_KOMPONEN, BARIS_RATA, BUTIR_BY_ID, BUTIR_RL38, diLuarKisaran, RL38_OTOPSI, saranBaris } from "./rl38.constants";
import { barisSirs, kunciUnit, parameterHasil, petaEfektif, selRata, susunRl38, susunUnit } from "./rl38.hitung";
import ExcelJS from "exceljs";
import { barisFormulir } from "./rl38.dokumen";
import { buildRl38Excel } from "./rl38.excel";
import { eksporRl38Schema, simpanPemetaanRl38Schema } from "./rl38.schema";
import type { BarisTindakan, PetaTersimpan, Rl38Result, TindakanLab } from "./rl38.types";

vi.mock("server-only", () => ({}));

const kode = (id: number) => BUTIR_BY_ID.get(id)?.kode;

describe("baris formulir (juknis SIRS 6.3 hal. 37–41)", () => {
  it("138 baris: ID refrl 1–138 tanpa 119 (kepala grup) + baris 23 Otopsi Klinik", () => {
    const ids = BUTIR_RL38.map((b) => b.id);
    expect(ids).toEqual([...Array.from({ length: 138 }, (_, i) => i + 1).filter((i) => i !== 119), RL38_OTOPSI]);
    expect(new Set(BUTIR_RL38.map((b) => b.kode)).size).toBe(138);
  });

  it("kode yang rusak di refrl (2.10, 2.20, 3.10) dan baris batas grup benar", () => {
    expect([kode(10), kode(19), kode(28), kode(29), kode(35)]).toEqual(["2.1", "2.10", "2.19", "2.20", "2.26"]);
    expect([kode(36), kode(45), kode(52), kode(53), kode(57)]).toEqual(["3.1", "3.10", "3.17", "4.1", "4.5"]);
    expect([kode(58), kode(65), kode(66), kode(71), kode(72)]).toEqual(["5.1", "5.8", "6.1", "6.6", "7"]);
    expect([kode(75), kode(81), kode(88), kode(89), kode(106)]).toEqual(["10.1", "11.1", "11.8", "12.1", "14.6"]);
    expect([kode(117), kode(118), kode(120), kode(122), kode(123)]).toEqual(["16.7", "17", "18.1", "18.3", "19.1"]);
    expect([kode(130), kode(137), kode(138), kode(RL38_OTOPSI)]).toEqual(["20.5", "21.7", "22", "23"]);
    expect(BUTIR_BY_ID.get(19)?.nama).toBe("Trigliserida");
    expect(BUTIR_BY_ID.get(45)?.nama).toBe("Anti HCV");
  });

  it("baris ber-rata-rata semuanya ada di formulir", () => {
    for (const id of [...BARIS_RATA.keys(), ...BARIS_KOMPONEN.keys()]) expect(BUTIR_BY_ID.has(id), String(id)).toBe(true);
    expect([...BARIS_KOMPONEN.keys()].filter((id) => BARIS_RATA.has(id))).toEqual([]);
    expect([...BARIS_KOMPONEN.keys()].map(kode)).toEqual(["1.6", "2.4", "2.23", "2.24", "2.25", "2.26", "3.15", "3.16"]);
  });
});

describe("pemetaan bawaan (nama nyata SIMGOS, 16 Des 2026)", () => {
  it("parameter panel", () => {
    const harap: [string, string, number | "kecualikan"][] = [
      ["DARAH RUTIN (RS)", "WBC", 3],
      ["DARAH RUTIN (RS)", "WBC Anak 3 - 5 Thn", 3],
      ["DARAH RUTIN (RS)", "LYM", 6],
      ["DARAH RUTIN (RS)", "MID", 6],
      ["DARAH RUTIN (RS)", "GRA", 6],
      ["DARAH RUTIN (RS)", "RBC", 4],
      ["DARAH RUTIN (RS)", "HGB", 1],
      ["DARAH RUTIN (RS)", "HCT", 2],
      ["DARAH RUTIN (RS)", "MCV", "kecualikan"],
      ["DARAH RUTIN (RS)", "MCHC", "kecualikan"],
      ["DARAH RUTIN (RS)", "PLT", 9],
      ["URINE RUTIN (RS)", "Albumin", 53],
      ["URINE RUTIN (RS)", "Urobilinogen", 54],
      ["URINE RUTIN (RS)", "Bilirubin", 55],
      ["URINE RUTIN (RS)", "BATERI", 56],
      ["URINE RUTIN (RS)", "pH", "kecualikan"],
      ["FESES/URINE (RS)", "MIKROSKOPIS TELUR CACING", 107],
      ["FESES/URINE (RS)", "WARNA", "kecualikan"],
      ["MALARIA (RS)", "Malaria (Mikroskopik)", "kecualikan"],
      ["RDT MALARIA (RS)", "Rapid Malaria PLASMODIUM VIVAX", 49],
    ];
    for (const [t, p, id] of harap) expect(saranBaris(t, p), `${t} / ${p}`).toBe(id);
  });

  it("tindakan tunggal", () => {
    const harap: [string, number | "kecualikan" | null][] = [
      ["LAJU ENDAP DARAH (RS)", 7],
      ["KIMIA DARAH TOTAL PROTEIN (RS)", 10],
      ["KIMIA DARAH ALBUMIN (RS)", 11],
      ["KIMIA DARAH BILLIRUBIN TOTAL / DIRECT (RS)", 13],
      ["KIMIA DARAH SGOT (RS)", 14],
      ["KIMIA DARAH SGPT (RS)", 15],
      ["KIMIA DARAH UREUM (RS)", 16],
      ["KIMIA DARAH CREATININ (RS)", 17],
      ["KIMIA DARAH URIC ACID (RS)", 18],
      ["KIMIA DARAH TRIGLYSERIDA (RS)", 19],
      ["KIMIA DARAH KHOLESTEROL (RS)", 20],
      ["KIMIA DARAH HDL CHIOLESTEROL (RS)", 21],
      ["KIMIA DARAH LDL CHOLERSTEROL (RS)", 22],
      ["CHOLESTEROL TOTAL ( KIMIA DARAH )", 20],
      ["KIMIA DARAH GLUKOSA (RS)", 23],
      ["Gula Darah Sewaktu & Puasa + 2 Jam PP (RS)", 23],
      ["KIMIA DARAH HbA1C (RS)", 24],
      ["KIMIA DARAH ALKALIPHOSFATTASE (RS)", 25],
      ["KIMIA DARAH GAMMA GT (RS)", 26],
      ["KIMIA DARAH AMILASE (RS)", 29],
      ["KIMIA DARAH LIPASE (RS)", 30],
      ["KIMIA DARAH CKMB (RS)", 32],
      ["KIMIA DARAH CK-NAT (RS)", 32],
      ["KIMIA DARAH ELEKTROLIT NA, K, CL (RS)", 34],
      ["WIDAL TEST (RS)", 36],
      ["RAPID IGG & IGM (RS)", 39],
      ["HBSAG (RS)", 40],
      ["Anti HCV (Rapid) (RS)", 45],
      ["HIV (RS)", 47],
      ["ANTI HIV (ELISA) (RS)", 47],
      ["NS1 (RS)", 48],
      ["T3 (ELISA) (RS)", 50],
      ["FT4 (ELISA) (RS)", 51],
      ["Anti TSHs (ELISA) (RS)", 52],
      ["NAPZA 6 PARAMETER (RS)", 57],
      ["METAMPHETAMINE (RS)", 57],
      ["DRUG MONITORING ( AMFETAMIN )", 57],
      ["BLOODING TIME (RS)", 58],
      ["CLOTTING TIME (RS)", 59],
      ["PT (RS)", 60],
      ["APTT (RS)", 61],
      ["TT (RS)", 62],
      ["D DIMER (RS)", 64],
      ["PAPSMEAR (RS)", 120],
      ["GOLONGAN DARAH (RS)", "kecualikan"],
      ["PIANOTES (RS)", "kecualikan"],
      ["REMATHOID FACTOR (RS)", "kecualikan"],
      ["KIMIA DARAH TROPONIM T (RS)", "kecualikan"],
      ["Igm Anti Salmonella (RS)", "kecualikan"],
      ["INR (RS)", "kecualikan"],
      ["Malaria (Mikroskopik)", "kecualikan"],
      // Butuh keputusan petugas: ukuran jaringan, hasil BTA, isi panel tak diketahui.
      ["BIOPSI JARINGAN (RS)", null],
      ["PEWARNAAN GRAM TB (RS)", null],
      ["HAEMOSTATIS (RS)", null],
      ["URINE RUTIN", null],
    ];
    for (const [t, id] of harap) expect(saranBaris(t, null), t).toBe(id);
  });

  it("tersimpan mengalahkan bawaan; NULL = dikecualikan; baris tak dikenal = belum", () => {
    expect(petaEfektif("HBSAG (RS)", "HbsAg", undefined)).toMatchObject({ status: "bawaan", rlId: 40 });
    expect(petaEfektif("HBSAG (RS)", "HbsAg", { rlId: 41 })).toMatchObject({ status: "terpetakan", rlId: 41, saran: 40 });
    expect(petaEfektif("HBSAG (RS)", "HbsAg", { rlId: null })).toMatchObject({ status: "dikecualikan", rlId: null });
    expect(petaEfektif("HBSAG (RS)", "HbsAg", { rlId: 119 })).toMatchObject({ status: "belum", rlId: null });
    expect(petaEfektif("GOLONGAN DARAH (RS)", "ANTI A", undefined)).toMatchObject({ status: "bawaan", rlId: null });
    expect(petaEfektif("BIOPSI KHUSUS (RS)", null, undefined)).toMatchObject({ status: "belum", rlId: null });
  });
});

describe("angka hasil", () => {
  it("bintang dibuang, bukan nilainya; koma = desimal", () => {
    const harap: [string, number | "kosong" | "takTerbaca"][] = [
      ["13.2", 13.2],
      ["9.9*", 9.9],
      ["*12.5", 12.5],
      ["61.2 *", 61.2],
      ["8,4*", 8.4],
      ["11.20.*", 11.2],
      ["95,*", 95],
      ["210.", 210],
      ["", "kosong"],
      ["-", "kosong"],
      ["--", "kosong"],
      [".", "kosong"],
      ["0", "kosong"],
      ["High", "takTerbaca"],
      ["NEGATIF", "takTerbaca"],
      ["1/80", "takTerbaca"],
      ["1.234,5", "takTerbaca"],
    ];
    for (const [teks, n] of harap) expect(bacaHasil(teks), teks).toBe(n);
  });

  it("kisaran lazim hanya menandai nilai yang jelas janggal", () => {
    expect(diLuarKisaran(17, 33)).toBe(true);
    expect(diLuarKisaran(17, 0.02)).toBe(true);
    expect(diLuarKisaran(17, 12)).toBe(false);
    expect(diLuarKisaran(1, 33.9)).toBe(true);
    expect(diLuarKisaran(1, 5.1)).toBe(false);
    expect(diLuarKisaran(25, 99999)).toBe(false);
  });
});

const DARAH: TindakanLab = {
  id: 10235,
  nama: "DARAH RUTIN (RS)",
  aktif: true,
  parameter: [
    { id: 8, nama: "HGB" },
    { id: 2, nama: "WBC" },
    { id: 3, nama: "WBC Anak 3 - 5 Thn" },
    { id: 4, nama: "LYM" },
    { id: 6, nama: "GRA" },
    { id: 10, nama: "MCV" },
  ],
};
const GLUKOSA: TindakanLab = {
  id: 10243,
  nama: "KIMIA DARAH GLUKOSA (RS)",
  aktif: true,
  parameter: [
    { id: 31, nama: "GLUKOSA PUASA" },
    { id: 32, nama: "GLUKOSA SEWAKTU" },
  ],
};
const GOLDAR: TindakanLab = { id: 10239, nama: "GOLONGAN DARAH (RS)", aktif: true, parameter: [{ id: 41, nama: "ANTI A" }] };
const BIOPSI: TindakanLab = { id: 10290, nama: "BIOPSI JARINGAN (RS)", aktif: true, parameter: [] };
const TINDAKAN = [DARAH, GLUKOSA, GOLDAR, BIOPSI];

const c = (tindakan: number, lk: boolean, n: number, o: Partial<BarisTindakan> = {}): BarisTindakan => ({
  tindakan,
  lk,
  n,
  diLab: true,
  tanpaHasil: 0,
  ...o,
});
const peta = (xs: PetaTersimpan[]) => new Map(xs.map((x) => [kunciUnit(x.tindakanId, x.parameterId), x]));

describe("susunan laporan", () => {
  const r = susunRl38({
    tindakan: TINDAKAN,
    peta: new Map(),
    cacah: [
      c(10235, true, 10, { tanpaHasil: 1 }),
      c(10235, false, 20),
      c(10235, true, 7, { diLab: false, tanpaHasil: 7 }),
      c(10243, false, 3),
      c(10239, true, 1),
      c(10290, true, 2),
    ],
    hasil: [
      { parameter: 8, lk: true, hasil: "14", n: 1 },
      { parameter: 8, lk: true, hasil: "8.0*", n: 2 },
      { parameter: 8, lk: false, hasil: "33.9", n: 1 },
      { parameter: 8, lk: false, hasil: "lisis", n: 4 },
      { parameter: 2, lk: true, hasil: "", n: 1 },
      { parameter: 3, lk: true, hasil: "9,5", n: 1 },
      { parameter: 6, lk: true, hasil: "60,5*", n: 2 },
      { parameter: 4, lk: true, hasil: "30", n: 3 },
      { parameter: 4, lk: true, hasil: "34*", n: 1 },
      { parameter: 4, lk: false, hasil: ".", n: 1 },
      { parameter: 31, lk: false, hasil: "100", n: 1 },
      { parameter: 31, lk: false, hasil: "0", n: 2 },
      { parameter: 32, lk: false, hasil: "200*", n: 2 },
    ],
    perTes: [],
  });
  const nilai = (id: number) => r.baris.find((b) => b.id === id)!.nilai;

  it("panel mengisi banyak baris; satu tindakan sekali per baris walau dua parameter menuju baris sama", () => {
    expect(nilai(1)).toMatchObject({ lk: 10, pr: 20 });
    expect(nilai(3)).toMatchObject({ lk: 10, pr: 20 });
    expect(nilai(6)).toMatchObject({ lk: 10, pr: 20 });
    expect(nilai(23)).toMatchObject({ lk: 0, pr: 3 });
    expect(nilai(9)).toMatchObject({ lk: 0, pr: 0 });
  });

  it("tindakan di luar ruang lab tidak dihitung, hanya dicatat", () => {
    expect(r.luarLab).toBe(7);
    expect(r.total).toEqual({ lk: 13, pr: 23 });
    expect(r.tanpaHasil).toBe(1);
  });

  it("rata-rata = jumlah angka ÷ banyaknya angka, termasuk nilai berbintang", () => {
    expect(nilai(1)).toMatchObject({ rataLk: 10, nRataLk: 3, rataPr: 33.9, nRataPr: 1 });
    expect(nilai(3)).toMatchObject({ rataLk: 9.5, nRataLk: 1, rataPr: null });
    expect(nilai(23)).toMatchObject({ rataPr: 166.67, nRataPr: 3 });
  });

  it("hitung jenis: rata-rata per komponen urut master, bukan satu angka gabungan", () => {
    const b = r.baris.find((x) => x.id === 6)!;
    expect(b.nilai).toMatchObject({ rataLk: null, rataPr: null });
    expect(b.komponen).toEqual([
      { nama: "LYM", rataLk: 31, rataPr: null, nRataLk: 4, nRataPr: 0 },
      { nama: "GRA", rataLk: 60.5, rataPr: null, nRataLk: 2, nRataPr: 0 },
    ]);
    // Gabungan = semua angka ÷ banyaknya angka, hanya bila diminta: (30×3 + 34 + 60,5×2) ÷ 6.
    expect(b.gabungan).toEqual({ rataLk: 40.83, rataPr: null, nRataLk: 6, nRataPr: 0 });
    expect(selRata(b, "lk", true)).toEqual({ jenis: "angka", n: 40.83 });
    expect(selRata(b, "lk").jenis).toBe("komponen");
    expect(selRata(b, "pr", true)).toEqual({ jenis: "keterangan", teks: "belum ada angka" });
    expect(r.baris.filter((x) => x.gabungan).map((x) => x.id)).toEqual([6]);
    expect(parameterHasil(susunUnit(TINDAKAN, new Map()), false)).toEqual([8, 2, 3, 4, 6, 31, 32]);
  });

  it("sel rata-rata menyebut alasan bila tanpa angka", () => {
    const sel = (id: number, sisi: "lk" | "pr") => selRata(r.baris.find((b) => b.id === id)!, sisi);
    expect(sel(1, "lk")).toEqual({ jenis: "angka", n: 10 });
    expect(sel(6, "lk")).toEqual({ jenis: "komponen", isi: [{ nama: "LYM", n: 31 }, { nama: "GRA", n: 60.5 }] });
    expect(sel(6, "pr")).toEqual({ jenis: "keterangan", teks: "belum ada angka" });
    expect(sel(3, "pr")).toEqual({ jenis: "keterangan", teks: "belum ada angka" });
    expect(sel(23, "lk")).toEqual({ jenis: "kosong" });
  });

  it("input SIRS: hanya baris terisi, satu angka per kolom", () => {
    const s = (gabung?: boolean) => new Map(barisSirs(r.baris, gabung).map((b) => [b.id, b]));
    expect([...s().keys()]).toEqual([1, 3, 6, 23]);
    expect(s().get(1)).toEqual({ id: 1, kode: "1.1", nama: "Hematologi Kadar Hemoglobin", lk: 10, pr: 20, rataLk: 10, rataPr: 33.9, catatan: null, perlu: false });
    expect(s().get(23)).toMatchObject({ lk: 0, rataLk: 0, rataPr: 166.67, catatan: null });
    expect(s().get(3)).toMatchObject({ rataLk: 9.5, rataPr: 0, perlu: true, catatan: "Belum ada angka hasil perempuan; lengkapi di SIMGOS sebelum input." });
    expect(s().get(6)).toMatchObject({ rataLk: 60.5, rataPr: 0, perlu: true });
    expect(s().get(6)!.catatan).toMatch(/^Rata-rata memakai GRA\. Belum ada angka hasil perempuan/);
    expect(s(true).get(6)).toMatchObject({ rataLk: 40.83, rataPr: 0 });
    expect(s(true).get(6)!.catatan).toMatch(/^Rata-rata gabungan LYM, GRA\./);
  });

  it("nilai janggal dulu, lalu teks yang bukan angka", () => {
    expect(r.periksa.map((p) => [p.hasil, p.alasan, p.n])).toEqual([
      ["33.9", "kisaran", 1],
      ["lisis", "bukanAngka", 4],
    ]);
  });

  it("status tindakan", () => {
    expect(Object.fromEntries(r.tindakan.map((t) => [t.id, t.status]))).toEqual({
      10235: "dilaporkan",
      10243: "dilaporkan",
      10239: "tidakDilaporkan",
      10290: "belum",
    });
  });

  it("pemetaan tersimpan memindahkan jumlah dan rata-rata", () => {
    const x = susunRl38({
      tindakan: TINDAKAN,
      peta: peta([
        { tindakanId: 10290, parameterId: 0, rlId: 123 },
        { tindakanId: 10235, parameterId: 8, rlId: null },
      ]),
      cacah: [c(10290, true, 2), c(10235, true, 5)],
      hasil: [{ parameter: 8, lk: true, hasil: "14", n: 5 }],
      perTes: [],
    });
    const n = (id: number) => x.baris.find((b) => b.id === id)!.nilai;
    expect(n(123)).toMatchObject({ lk: 2 });
    expect(n(1)).toMatchObject({ lk: 0, rataLk: null });
    expect(n(3)).toMatchObject({ lk: 5 });
  });
});

describe("hasil kualitatif", () => {
  it("diseragamkan tanpa meneruskan teks bebas", () => {
    const harap: [string, string | null][] = [
      ["NEGATIF", "Negatif"],
      ["Negatif '", "Negatif"],
      ["NEGFATIF", "Negatif"],
      ["NAGATIF", "Negatif"],
      ["NEGATFI", "Negatif"],
      ["Non Reakif", "Negatif"],
      ["REAKTIF", "Positif"],
      ["Positif*", "Positif"],
      ["1/160*", "1/160"],
      ["+2", "+2"],
      ["0-1", "0-1"],
      ["", null],
      [" - ", null],
      [".", null],
      ["Tn. Contoh, curiga ganas", "Lainnya"],
    ];
    for (const [teks, h] of harap) expect(bacaHasilTeks(teks), teks).toBe(h);
    expect(["NEGATIF", "1/80*", "320", "POSITIF", ""].map(bacaTiter)).toEqual([0, 80, null, null, null]);
  });

  const WIDAL: TindakanLab = { id: 10266, nama: "WIDAL TEST (RS)", aktif: true, parameter: [{ id: 51, nama: "TYPHI O" }, { id: 52, nama: "TYPHI H" }] };
  const NS1: TindakanLab = { id: 10270, nama: "NS1 (RS)", aktif: true, parameter: [{ id: 61, nama: "Rapid Dengue Ns1" }] };
  const IG: TindakanLab = { id: 10271, nama: "RAPID IGG & IGM (RS)", aktif: true, parameter: [{ id: 71, nama: "IgG" }, { id: 72, nama: "IgM" }] };
  const w = (id: string, parameter: number, lk: boolean, hasil: string) => ({ id, parameter, lk, hasil, rujukan: "1/80" });
  const r = susunRl38({
    tindakan: [WIDAL, NS1, IG],
    peta: new Map(),
    cacah: [c(10266, true, 4), c(10266, false, 1), c(10270, true, 5), c(10271, false, 2)],
    hasil: [
      { parameter: 61, lk: true, hasil: "NEGATIF", n: 2 },
      { parameter: 61, lk: true, hasil: "Negatfi", n: 1 },
      { parameter: 61, lk: true, hasil: "POSITIF*", n: 2 },
      { parameter: 72, lk: false, hasil: "Positif", n: 1 },
      { parameter: 71, lk: false, hasil: "Negatif", n: 2 },
    ],
    perTes: [
      w("a", 51, true, "1/80"), w("a", 52, true, "1/320*"),
      w("b", 51, true, "NEGATIF"), w("b", 52, true, "Negatif"),
      w("c", 51, true, "1/20"), w("c", 52, true, "NEGATIF"),
      w("d", 51, true, "1/360"), w("d", 52, true, "320"),
    ],
  });
  const sel = (id: number, sisi: "lk" | "pr") => selRata(r.baris.find((b) => b.id === id)!, sisi);

  it("Widal: satu kesimpulan per pemeriksaan terhadap nilai rujukan lab", () => {
    expect(parameterHasil(susunUnit([WIDAL, NS1], new Map()), true)).toEqual([51, 52]);
    expect(sel(36, "lk")).toEqual({ jenis: "hasil", isi: [{ nama: null, hasil: [{ hasil: "Positif", n: 2 }, { hasil: "Negatif", n: 2 }] }] });
    expect(sel(36, "pr")).toEqual({ jenis: "keterangan", teks: "belum ada hasil" });
    expect(r.periksa.map((p) => [p.hasil, p.alasan, p.n])).toEqual([["1/360", "titer", 1], ["320", "titer", 1]]);
    // Tepat di nilai rujukan = Negatif; rujukan yang tersimpan di hasil mengalahkan bawaan 1/80.
    const satu = (hasil: string, rujukan: string) =>
      susunRl38({ tindakan: [WIDAL], peta: new Map(), cacah: [c(10266, true, 1)], hasil: [], perTes: [{ ...w("x", 51, true, hasil), rujukan }] }).baris.find(
        (b) => b.id === 36,
      )!.hasilTeks[0].lk[0].hasil;
    expect([satu("1/80", "1/80"), satu("1/160", "1/80"), satu("1/160", "1/160"), satu("1/160", ""), satu("1/80", "")]).toEqual([
      "Negatif",
      "Positif",
      "Negatif",
      "Positif",
      "Negatif",
    ]);
  });

  it("input SIRS: rata-rata baris kualitatif tetap 0; beberapa zat tidak dipilihkan", () => {
    expect(barisSirs(r.baris).map((b) => [b.nama, b.rataLk, b.rataPr, b.perlu])).toEqual([
      ["Imunologi Klinik Widal", 0, 0, false],
      ["Imunologi Klinik Dengue IgG-IgM", 0, 0, false],
      ["Imunologi Klinik NS1 (non structure antigen) Dengue", 0, 0, false],
    ]);
    const BILI: TindakanLab = { id: 10299, nama: "BILLIRUBIN (RS)", aktif: true, parameter: [{ id: 91, nama: "TOTAL" }, { id: 92, nama: "DIRECT" }] };
    const x = susunRl38({ tindakan: [BILI], peta: new Map(), cacah: [c(10299, true, 1)], hasil: [{ parameter: 91, lk: true, hasil: "1.2", n: 1 }], perTes: [] });
    expect(barisSirs(x.baris)).toMatchObject([{ id: 13, lk: 1, rataLk: 0, perlu: true }]);
  });

  it("HIV: satu kesimpulan per pemeriksaan, yang berbeda tidak diputuskan", () => {
    const HIV: TindakanLab = { id: 10278, nama: "HIV (RS)", aktif: true, parameter: [{ id: 81, nama: "Merk 1" }, { id: 82, nama: "Merk 2" }, { id: 83, nama: "Merk 3" }] };
    const tes = (id: string, lk: boolean, hasil: string[]) => hasil.map((x, i) => w(id, 81 + i, lk, x));
    expect(parameterHasil(susunUnit([HIV], new Map()), false)).toEqual([]);
    const x = susunRl38({
      tindakan: [HIV],
      peta: new Map(),
      cacah: [c(10278, true, 4), c(10278, false, 3)],
      hasil: [],
      perTes: [
        ...tes("a", true, ["NEGATIF", "Non Reakif", "Negatif '"]),
        ...tes("b", true, ["NEGATIF", "", ""]),
        ...tes("c", true, ["POSITIF", "NEGATIF", "NEGATIF"]),
        ...tes("d", true, ["REAKTIF", "POSITIF", "Positif*"]),
        ...tes("e", false, ["POSITIF", "", ""]),
        ...tes("f", false, ["", "-", ""]),
      ],
    });
    const b = x.baris.find((y) => y.id === 47)!;
    expect(b.hasilTeks).toEqual([
      { nama: null, lk: [{ hasil: "Positif", n: 1 }, { hasil: "Negatif", n: 2 }, { hasil: "Tidak sepakat", n: 1 }], pr: [{ hasil: "Positif", n: 1 }] },
    ]);
    expect(x.periksa.map((p) => [p.hasil, p.alasan, p.n, p.lokasi])).toEqual([
      ["Tidak sepakat", "kesimpulan", 1, []],
      ["Positif, alat uji lain kosong", "kesimpulan", 1, []],
    ]);
  });

  it("NS1 dijumlah per hasil; beberapa parameter dipisah menurut nama", () => {
    expect(sel(48, "lk")).toEqual({ jenis: "hasil", isi: [{ nama: null, hasil: [{ hasil: "Positif", n: 2 }, { hasil: "Negatif", n: 3 }] }] });
    expect(sel(48, "pr")).toEqual({ jenis: "kosong" });
    expect(sel(39, "pr")).toEqual({
      jenis: "hasil",
      isi: [{ nama: "IgG", hasil: [{ hasil: "Negatif", n: 2 }] }, { nama: "IgM", hasil: [{ hasil: "Positif", n: 1 }] }],
    });
  });
});

describe("ekspor Excel", () => {
  const hasil = (cacah: BarisTindakan[]): Rl38Result => ({
    ...susunRl38({ tindakan: TINDAKAN, peta: new Map(), cacah, hasil: [], perTes: [] }),
    periode: { from: "2026-11-01", to: "2026-11-30", berjalan: false },
    judulPeriode: "November 2026",
    satuan: "Bulan",
    instansi: null,
    updatedAt: "2026-12-16T00:00:00.000Z",
  });
  const baca = async (r: Rl38Result, hanyaTerisi: boolean) => {
    const wb = new ExcelJS.Workbook();
    const buf = await buildRl38Excel(r, { generatedAt: new Date("2026-12-16T00:00:00Z"), by: "Uji", hanyaTerisi, gabung: false });
    await wb.xlsx.load(buf as unknown as ExcelJS.Buffer);
    const ws = wb.getWorksheet("RL 3.8")!;
    const butir: string[] = [];
    let teks = "";
    ws.eachRow((row) => {
      teks += `${row.getCell(1).text}|`;
      if (typeof row.getCell(3).value === "number") butir.push(row.getCell(1).text);
    });
    return { butir, teks };
  };

  it("bawaan membuang baris 0 dan kepala kelompok yang kosong; kode baris tetap", async () => {
    const r = hasil([c(10243, false, 3)]);
    expect(barisFormulir(r, true).map((x) => x.jenis)).toEqual(["bab", "grup", "butir"]);
    const x = await baca(r, true);
    expect(x.butir).toEqual([kode(23)]);
    expect(x.teks).toContain("137 dari 138 baris formulir bernilai 0 dan tidak ditampilkan");
    expect(eksporRl38Schema.parse({})).toEqual({ format: "xlsx", baris: "terisi", hitungJenis: "komponen" });
  });

  it("baris=semua memuat 138 baris tanpa catatan", async () => {
    const x = await baca(hasil([c(10243, false, 3)]), false);
    expect(x.butir).toHaveLength(138);
    expect(x.teks).not.toContain("tidak ditampilkan");
  });

  it("lembar Input SIRS: angka tanpa pemisah ribuan", async () => {
    const wb = new ExcelJS.Workbook();
    const buf = await buildRl38Excel(hasil([c(10243, false, 1470)]), { generatedAt: new Date("2026-12-16T00:00:00Z"), by: "Uji", hanyaTerisi: true, gabung: false });
    await wb.xlsx.load(buf as unknown as ExcelJS.Buffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual(["RL 3.8", "Input SIRS", "Per Tindakan"]);
    const isi: unknown[] = [];
    wb.getWorksheet("Input SIRS")!.eachRow((row) => {
      if (typeof row.getCell(3).value === "number") isi.push([1, 2, 3, 4, 5, 6].map((i) => row.getCell(i).value), row.getCell(4).numFmt, row.getCell(6).numFmt);
    });
    expect(isi).toEqual([[kode(23), "Kimia Klinik Glukosa Sewaktu/Puasa/2 jam PP", 0, 1470, 0, 0], "0", "0.00"]);
  });

  it("periode tanpa pemeriksaan tetap menjadi berkas yang sah", async () => {
    const x = await baca(hasil([]), true);
    expect(x.butir).toEqual([]);
    expect(x.teks).toContain("138 dari 138 baris formulir bernilai 0");
  });
});

describe("schema simpan pemetaan", () => {
  const ok = (perubahan: unknown) => simpanPemetaanRl38Schema.safeParse({ perubahan }).success;
  it("menerima tujuan yang sah dan menolak sisanya", () => {
    expect(ok([{ tindakanId: 10235, parameterId: 10235008, tujuan: 1 }])).toBe(true);
    expect(ok([{ tindakanId: 10290, parameterId: 0, tujuan: "kecualikan" }])).toBe(true);
    expect(ok([])).toBe(false);
    expect(ok([{ tindakanId: 10235, parameterId: 1, tujuan: "hapus" }])).toBe(false);
    expect(ok([{ tindakanId: 99999, parameterId: 1, tujuan: 1 }])).toBe(false);
    expect(ok([{ tindakanId: 1, parameterId: 1, tujuan: 1, lain: 1 }])).toBe(false);
    const satu = { tindakanId: 1, parameterId: 1, tujuan: 1 };
    expect(ok([satu, { ...satu, tujuan: 2 }])).toBe(false);
    expect(ok(Array.from({ length: 201 }, (_, i) => ({ ...satu, parameterId: i })))).toBe(false);
  });
});
