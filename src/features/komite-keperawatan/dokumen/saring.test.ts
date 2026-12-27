import { describe, expect, it } from "vitest";
import { perBulan, saringDokumen, SARING_KOSONG, SELURUH_KOMITE, uraiSaringDokumen } from "./saring";

const dok = [
  { judul: "SK Komite Keperawatan", nomor: "188/12/RSUD/2027", jenis: "SK", tanggal: "2027-08-20", kelompok: null, asal: null },
  { judul: "Undangan sosialisasi SPK", nomor: "", jenis: "UNDANGAN", tanggal: "2027-08-02", kelompok: "KREDENSIAL", asal: { label: "Sosialisasi SPK, Agustus", href: "" } },
  { judul: "Hasil audit asuhan", nomor: "", jenis: "LAPORAN", tanggal: "2027-07-28", kelompok: "MUTU", asal: { label: "Audit asuhan keperawatan, Juli", href: "" } },
] as const;
const judul = (d: readonly { judul: string }[]) => d.map((x) => x.judul);

describe("saringDokumen", () => {
  it("tanpa saringan mengembalikan semuanya, urutannya tetap", () => {
    expect(saringDokumen(dok, SARING_KOSONG, "")).toEqual(dok);
  });
  it("mencari di judul, nomor, jenis, dan kegiatan asalnya; semua kata harus ada", () => {
    expect(judul(saringDokumen(dok, SARING_KOSONG, "188/12"))).toEqual(["SK Komite Keperawatan"]);
    expect(judul(saringDokumen(dok, SARING_KOSONG, "laporan  KEGIATAN"))).toEqual(["Hasil audit asuhan"]);
    expect(judul(saringDokumen(dok, SARING_KOSONG, "undangan agustus"))).toEqual(["Undangan sosialisasi SPK"]);
    expect(saringDokumen(dok, SARING_KOSONG, "undangan juli")).toEqual([]);
  });
  it("menyaring bulan, jenis, dan subkomite bersamaan", () => {
    expect(judul(saringDokumen(dok, { ...SARING_KOSONG, bulan: "8" }, ""))).toHaveLength(2);
    expect(judul(saringDokumen(dok, { bulan: "8", jenis: "UNDANGAN", kelompok: "KREDENSIAL" }, ""))).toEqual(["Undangan sosialisasi SPK"]);
    expect(judul(saringDokumen(dok, { ...SARING_KOSONG, kelompok: SELURUH_KOMITE }, ""))).toEqual(["SK Komite Keperawatan"]);
  });
});

describe("uraiSaringDokumen", () => {
  const urai = (q: string) => uraiSaringDokumen(new URLSearchParams(q));
  it("membaca nilai yang dikenal", () => {
    expect(urai("bulan=12&jenis=SK&kelompok=ETIK")).toEqual({ bulan: "12", jenis: "SK", kelompok: "ETIK" });
    expect(urai("kelompok=KOMITE").kelompok).toBe(SELURUH_KOMITE);
  });
  it("mengabaikan nilai asing, termasuk nama bawaan objek", () => {
    expect(urai("bulan=13&jenis=toString&kelompok=__proto__")).toEqual(SARING_KOSONG);
    expect(urai("bulan=01").bulan).toBe("");
  });
});

it("perBulan mengelompokkan menurut tanggal dokumennya", () => {
  expect(perBulan(dok).map((b) => [b.label, b.isi.length])).toEqual([
    ["Agustus 2027", 2],
    ["Juli 2027", 1],
  ]);
});
