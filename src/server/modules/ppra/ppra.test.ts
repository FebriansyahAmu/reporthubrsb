import { describe, expect, it, vi } from "vitest";
import { ZAT, ZAT_LAIN } from "./ppra.constants";
import { aturanPakai, dosisTertulis, layananDari, nilaiObat, pilah, rawatInapPer, saring, susunKode } from "./ppra.hitung";
import { ppraQuerySchema, simpanPetaObatSchema } from "./ppra.schema";
import type { BarisKode, ItemResep, ObatSimgos } from "./ppra.types";

vi.mock("server-only", () => ({}));

const obat = (nama: string, generik = "", x: Partial<ObatSimgos> = {}): ObatSimgos => ({ id: 1, nama, generik, kategori: "Tablet", aktif: true, bertanda: false, ...x });
const nilai = (nama: string, generik = "", x: Partial<ObatSimgos> = {}) => nilaiObat([obat(nama, generik, x)], new Map())[0];

describe("mengenali antibiotik", () => {
  // Nama barang seperti di SIMGOS, dengan ejaan yang berubah tiap pengadaan. true = ada di daftar 22 obat PPRA.
  it.each<[string, string, boolean]>([
    ["Azithromicin 500mg (RS 2026) ", "azitromisin", true],
    ["Azitromisin/Azithromy", "azitromisin", true],
    ["Cefadoxil / Widroxil Botol", "sefadroksil", true],
    ["Sefadroksil kaps/tab 500 mg (2025)", "sefadroksil", true],
    ["CEFIXIM 200 MG (DAU rs 26)", "sefiksim", true],
    ["Cefixime Syr 100 mg/5 ml (2024)", "sefiksim", true],
    ["Ciprofloksasin tab 500 mg (2025)", "siprofloksasin", true],
    ["Ciprofloxacin hydrochloride (Hcl) (2022Ecat)", "siprofloksasin", true],
    ["Clindamicin (HCl) 300 mg", "klindamisin", true],
    ["Klindamicyn 300 mg (2025)", "klindamisin", true],
    ["Doksisiklin 100 mg (2025)", "doksisiklin", true],
    ["Eritromicin 500 mg", "eritromisin", true],
    ["Metronidazol INFUS 500mg (RS 2026)", "metronidazol", true],
    ["Cefotaxime Sodium 1 Gr Inj (2024 PL)", "sefotaksim", true],
    ["CEFTRIAXON 1 GR (DAU RS 26)", "seftriakson", true],
    ["Amoksisilin sir kering 125mg/5 ml (2025)", "amoksisilin", true],
    ["Amoxicillin 100 mg/ml Drops (2023DAK)", "amoksisilin", true],
    ["Amokxicillin 500 mg Tab (hibah)", "amoksisilin", false],
    ["Amoxicillin sirup kering 250ml/5ml", "amoksisilin", false],
    ["Ampicillin inj", "ampisilin", true],
    ["Ampicillin 500 mg", "ampisilin", false],
    ["Cotrimoksazol 480 mg (Dewasa) ", "kotrimoksazol", true],
    ["Kotrimoksazole Dewasa (2025)", "kotrimoksazol", true],
    ["cotrimoksazole  sir ", "kotrimoksazol", false],
    ["Kotrimoksazole / Kombinasi tiap 5 ml suspensi : sulfametoksazol 200 mg + trimetoprim 40 mg (2025)", "kotrimoksazol", false],
    ["Gentamicin SK (2024)", "gentamisin", true],
    ["Gentamisin Salf Mata (hibah)", "gentamisin", true],
    ["Gentamicin tts mata 0,3% (2025)", "gentamisin", false],
    ["Cloramfenicol SM 2023Ecat", "kloramfenikol", false],
    ["Chloramphenicol/ kloramfenikol tetes telinga 3%", "kloramfenikol", false],
    ["Levofloxacin / Hemihydrate (2022 Ecat)", "levofloksasin", false],
    ["Linkomisin 500 mg / Tamcocin (2022 PL)", "linkomisin", false],
    ["Meropenem 1 gr Inj (RS 2026)", "meropenem", false],
    ["Cefazolin Inj  (RS 2026)", "sefazolin", false],
    ["Oxytetracyclin SM", "tetrasiklin", false],
  ])("%s → %s", (nama, zat, daftar) => {
    expect(nilai(nama)).toMatchObject({ zat, daftar, status: "dihitung", bawaan: "dihitung" });
  });

  it("nama dagang dikenali dari generiknya", () => {
    expect(nilai("Cendo LFX Minidose 0,6ml (RS 2026)", "Levofloxacin")).toMatchObject({ zat: "levofloksasin", status: "dihitung" });
  });

  it.each([
    ["Piridoksin / Vit.B6 Tab (2024)", "Pyridoxine"],
    ["Pirantel Pamoat 125 mg (2026)", "-"],
    ["Mometaosne Furoate 0,1% Krim 10g (2026)", "Mometasone furoate"],
    ["Asiklovir 400 mg", ""],
    ["Paracetamol 500 mg", ""],
    ["Insulin Aspart", ""],
    ["Magnesium Sulfat 40%", ""],
  ])("bukan antibiotik: %s", (nama, generik) => {
    expect(nilai(nama, generik)).toMatchObject({ zat: null, status: "tidak" });
  });

  it("nama yang mirip, atau bertanda di SIMGOS, diminta dicek dan belum dihitung", () => {
    expect(nilai("Sefprozil 500 mg")).toMatchObject({ zat: null, status: "cek" });
    expect(nilai("Cefaclor 500 mg")).toMatchObject({ zat: null, status: "cek" });
    expect(nilai("Minocycline 100 mg")).toMatchObject({ zat: null, status: "cek" });
    expect(nilai("Obat Baru", "", { bertanda: true })).toMatchObject({ zat: null, status: "cek" });
  });

  it("pengaturan petugas mengalahkan bawaan", () => {
    const [a, b] = nilaiObat([obat("Meropenem 1 gr", "", { id: 1 }), obat("Salep Racikan", "", { id: 2 })], new Map([[1, false], [2, true]]));
    expect(a).toMatchObject({ zat: "meropenem", status: "tidak", bawaan: "dihitung" });
    expect(b).toMatchObject({ zat: ZAT_LAIN, status: "dihitung", bawaan: "tidak" });
  });

  it("ID zat unik dan lolos skema saringan", () => {
    expect(new Set(ZAT.map((z) => z.id)).size).toBe(ZAT.length);
    for (const z of [...ZAT.map((x) => x.id), ZAT_LAIN]) expect(ppraQuerySchema.parse({ from: "2026-11-01", to: "2026-11-30", obat: z }).obat).toBe(z);
  });
});

const OBAT = new Map(nilaiObat([obat("Cefixime 200 mg", "", { id: 1 }), obat("Meropenem 1 g", "", { id: 2 }), obat("Cefaclor 500 mg", "", { id: 3 })], new Map()).map((o) => [o.id, o]));
let urut = 0;
const item = (x: Partial<ItemResep> = {}): ItemResep => ({
  id: String(++urut), resep: `R${urut}`, tanggal: "2026-11-03 09:15", barang: 1, nopen: "P1", norm: 1, dpjp: 1, jk: 3, ruangan: "Interna",
  dosis: "200 mg", frekuensi: "per 12 jam", rute: "Oral", keterangan: "", statusResep: 2, itemDihapus: false, kunjunganBatal: false, ...x,
});

describe("memilah item resep", () => {
  it("yang batal, ditulis ulang, atau dihapus tidak dihitung dan disebutkan jumlahnya", () => {
    const { masuk, luar } = pilah(
      [item(), item({ statusResep: 1 }), item({ statusResep: 0 }), item({ kunjunganBatal: true }), item({ statusResep: 3 }), item({ itemDihapus: true })],
      OBAT,
    );
    expect(masuk).toHaveLength(2);
    expect(luar).toEqual({ batal: 2, ditulisUlang: 1, dihapus: 1, cek: [] });
  });

  it("obat yang belum ditentukan dilaporkan terpisah, tanpa yang batal", () => {
    const { masuk, luar } = pilah([item({ barang: 3 }), item({ barang: 3 }), item({ barang: 3, statusResep: 0 })], OBAT);
    expect(masuk).toHaveLength(0);
    expect(luar).toEqual({ batal: 0, ditulisUlang: 0, dihapus: 0, cek: [{ nama: "Cefaclor 500 mg", item: 2 }] });
  });
});

describe("saringan & ringkasan", () => {
  const items = [
    item({ resep: "A", norm: 1, jk: 1 }),
    item({ resep: "A", norm: 1, jk: 1, barang: 2 }),
    item({ resep: "B", norm: 2, jk: 2 }),
    item({ resep: "C", norm: 2, jk: 3 }),
    item({ resep: "D", norm: 3, jk: 7 }),
  ];
  it("tanpa saringan", () => {
    const { ringkas, baris } = saring(items, OBAT, { layanan: "semua", obat: "" });
    expect(baris).toHaveLength(5);
    expect(ringkas).toMatchObject({ item: 5, resep: 4, pasien: 3, layanan: { semua: 5, rj: 1 + 1, igd: 1, ri: 1 } });
    expect(ringkas.obat).toEqual([{ id: "sefiksim", nama: "Sefiksim", item: 4 }, { id: "meropenem", nama: "Meropenem", item: 1 }]);
  });
  it("jumlah tiap pilihan mengikuti saringan yang satunya", () => {
    const { ringkas, baris } = saring(items, OBAT, { layanan: "rj", obat: "sefiksim" });
    expect(baris.map((b) => b.resep)).toEqual(["A"]);
    expect(ringkas.layanan).toEqual({ semua: 4, rj: 1, igd: 1, ri: 1 });
    expect(ringkas.obat.map((o) => [o.id, o.item])).toEqual([["meropenem", 1], ["sefiksim", 1]]);
  });
  it("jenis ruang di luar RJ/IGD/RI tidak dipaksakan", () => expect([1, 2, 3, 7].map(layananDari)).toEqual(["rj", "igd", "ri", null]));
});

describe("dosis & aturan pakai", () => {
  it.each(["500 mg", "2x1", "1", "topikal", "0,5 ml", "½ tab"])("ditulis apa adanya: %s", (dosis) => expect(dosisTertulis({ dosis })).toBe(dosis));
  it.each(["", "-", "--", "-+", ".", "0"])("dianggap tidak ditulis: '%s'", (dosis) => expect(dosisTertulis({ dosis })).toBe(""));

  it.each<[Partial<ItemResep>, string]>([
    [{}, "per 12 jam, Oral"],
    [{ keterangan: "habiskan" }, "per 12 jam, Oral (habiskan)"],
    [{ keterangan: "-" }, "per 12 jam, Oral"],
    [{ keterangan: "(ST)" }, "per 12 jam, Oral (ST)"],
    [{ keterangan: "sesudah makan (habiskan)" }, "per 12 jam, Oral, sesudah makan (habiskan)"],
    [{ dosis: "1 x 2 gr", keterangan: "1x2 GR" }, "per 12 jam, Oral"],
    [{ dosis: "-", keterangan: "2x200mg" }, "per 12 jam, Oral (2x200mg)"],
    [{ frekuensi: "" }, "Oral"],
    [{ frekuensi: "", rute: "", keterangan: "oles tipis" }, "oles tipis"],
    [{ frekuensi: "", rute: "" }, ""],
  ])("%j → %s", (x, hasil) => expect(aturanPakai(item(x))).toBe(hasil));

  it("jumlah yang tidak ditulis mengikuti saringan", () => {
    const items = [item({ dosis: "-", jk: 3 }), item({ dosis: "", jk: 2 }), item({ jk: 3 })];
    expect(saring(items, OBAT, { layanan: "semua", obat: "" }).ringkas.tanpaDosis).toBe(2);
    expect(saring(items, OBAT, { layanan: "ri", obat: "" }).ringkas.tanpaDosis).toBe(1);
  });
});

describe("rawat inap", () => {
  const k = (nopen: string, nomor: string, masuk: string, keluar: string | null) => ({ nopen, nomor, masuk, keluar });
  it("pindah ruang dihitung satu masa rawat; urutan baris tidak berpengaruh", () => {
    const m = rawatInapPer([k("P1", "2", "2026-11-05 10:00", "2026-11-08 08:00"), k("P1", "1", "2026-11-02 23:50", "2026-11-05 10:00")]);
    expect(m.get("P1")).toEqual({ masuk: "2026-11-02 23:50", keluar: "2026-11-08 08:00", los: 6 });
  });
  it("keluar pada hari yang sama = 0, masih dirawat = kosong", () => {
    const m = rawatInapPer([k("P1", "1", "2026-11-02 01:00", "2026-11-02 20:00"), k("P2", "2", "2026-11-02 01:00", "2026-11-03 09:00"), k("P2", "3", "2026-11-03 09:00", null)]);
    expect(m.get("P1")?.los).toBe(0);
    expect(m.get("P2")).toEqual({ masuk: "2026-11-02 01:00", keluar: null, los: null });
  });
  it("melewati pergantian tahun", () => expect(rawatInapPer([k("P1", "1", "2025-12-30 10:00", "2026-01-02 09:00")]).get("P1")?.los).toBe(3));
});

describe("teks diagnosa & tindakan", () => {
  const b = (kode: string, teks = "", x: Partial<BarisKode> = {}): BarisKode => ({ nopen: "P1", jenis: "diagnosa", kode, teks, utama: false, grouper: false, ...x });
  const ICD = new Map([["J18.9", "Pneumonia, unspecified"], ["I10", "Essential (primary) hypertension"]]);
  it("utama lebih dulu, kode ganda sekali, nama dari master ICD", () => {
    expect(susunKode([b("I10", "HPT"), b("J18.9", "-", { utama: true }), b("I10", "z")], ICD)).toEqual(["J18.9 Pneumonia, unspecified", "I10 Essential (primary) hypertension"]);
  });
  it("klinis didahulukan; grouper hanya bila tidak ada klinis berkode", () => {
    expect(susunKode([b("J18.9", "", { grouper: true }), b("I10")], ICD)).toEqual(["I10 Essential (primary) hypertension"]);
    expect(susunKode([b("J18.9", "", { grouper: true }), b("", "Demam naik turun")], ICD)).toEqual(["Demam naik turun", "J18.9 Pneumonia, unspecified"]);
  });
  it("kode tak dikenal memakai ketikan petugas bila bermakna", () => {
    expect(susunKode([b("X99", "Luka gigit"), b("Y99", "-"), b("", "-")], ICD)).toEqual(["X99 Luka gigit", "Y99"]);
    expect(susunKode([], ICD)).toEqual([]);
  });
});

describe("skema", () => {
  const p = { from: "2026-11-01", to: "2026-11-30" };
  it("bawaan dan batas", () => {
    expect(ppraQuerySchema.parse(p)).toEqual({ ...p, layanan: "semua", obat: "", cari: "", halaman: 1 });
    for (const x of [{ to: "2026-10-01" }, { to: "2027-12-01" }, { from: "2026-02-30" }, { layanan: "x" }, { obat: "a'b" }, { halaman: 0 }, { cari: "x".repeat(61) }]) {
      expect(ppraQuerySchema.safeParse({ ...p, ...x }).success).toBe(false);
    }
  });
  it("simpan pengaturan obat", () => {
    const ok = { barangId: 5, tujuan: "hitung" };
    expect(simpanPetaObatSchema.safeParse({ perubahan: [ok] }).success).toBe(true);
    for (const perubahan of [[], [ok, ok], [{ ...ok, tujuan: "hapus" }], [{ ...ok, barangId: 0 }], [{ ...ok, lain: 1 }]]) expect(simpanPetaObatSchema.safeParse({ perubahan }).success).toBe(false);
  });
});
