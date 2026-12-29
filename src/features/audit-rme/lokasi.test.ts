import { describe, expect, it } from "vitest";
import type { LokasiJenis } from "@/server/modules/audit-rme/petugas.penugasan";
import { bacaLokasi, kodeLokasi, lewatTombol, namaLokasi, opsiLokasiLain, SEMUA } from "./lokasi";

const ruang = (id: string, nama: string, petugas = 0) => ({ id, nama, petugas });
const POHON: LokasiJenis[] = [
  {
    jenis: 3,
    label: "Rawat Inap",
    petugas: 2,
    grup: [
      { ...ruang("1040302", "ANAK"), ruang: [ruang("104030203", "ANAK KELAS 3")] },
      { ...ruang("1040301", "INTERNA", 2), ruang: [ruang("104030101", "INTERNA KELAS 1", 1), ruang("104030103", "INTERNA KELAS 3", 1)] },
    ],
  },
  {
    jenis: 2,
    label: "Gawat Darurat",
    petugas: 3,
    grup: [{ ...ruang("1040101", "GAWAT DARURAT", 3), ruang: [ruang("104010103", "IRDA", 2), ruang("104010104", "IRDO", 1)] }],
  },
  { jenis: 11, label: "Farmasi", petugas: 0, grup: [{ ...ruang("1050104", "FARMASI"), ruang: [ruang("105010401", "DEPO A"), ruang("105010405", "DEPO B")] }] },
  { jenis: 4, label: "Laboratorium", petugas: 6, grup: [{ ...ruang("1050201", "LAB"), ruang: [ruang("105020101", "LABORATORIUM SENTRAL", 6)] }] },
  { jenis: null, label: "Lainnya", petugas: 1, grup: [{ ...ruang("1040202", "UNIT"), ruang: [ruang("104020202", "UNIT TRANSFUSI", 1)] }] },
];
const GRUP = opsiLokasiLain(POHON);
const opsi = (label: string) => GRUP.find((g) => g.label === label)?.opsi.map((o) => o.label);

describe("kode lokasi", () => {
  it.each([
    [{}, SEMUA],
    [{ kelompok: "KLINIS" as const }, "k:KLINIS"],
    [{ jenis: 2 }, "j:2"],
    [{ jenis: 3, ruangan: "1040301" }, "r:3:1040301"],
    [{ jenis: undefined, ruangan: "104020202" }, "r::104020202"],
  ])("bolak-balik tanpa berubah: %j", (sel, kode) => {
    expect(kodeLokasi(sel)).toBe(kode);
    expect(bacaLokasi(kode)).toEqual(sel);
  });
  it("kode rusak = semua lokasi", () => {
    for (const v of ["", "x", "j:", "r:3:"]) expect(bacaLokasi(v)).toEqual({});
  });
});

describe("opsiLokasiLain", () => {
  it("layanan yang punya tombol tidak diulang di dropdown", () => {
    const nilai = GRUP.flatMap((g) => g.opsi.map((o) => o.value));
    expect(nilai.filter(lewatTombol)).toEqual([]);
    expect(new Set(nilai).size).toBe(nilai.length);
  });
  it("setiap ruangan ada di dropdown", () => {
    const nilai = GRUP.flatMap((g) => g.opsi.map((o) => o.value)).join(" ");
    for (const r of POHON.flatMap((j) => j.grup.flatMap((g) => g.ruang))) expect(nilai).toContain(r.id);
  });
  it("pilihan gabungan hanya bila berguna", () => {
    expect(opsi("Rawat Inap")).toEqual(["ANAK KELAS 3", "INTERNA (semua)", "INTERNA KELAS 1", "INTERNA KELAS 3"]);
    expect(opsi("Gawat Darurat")).toEqual(["IRDA", "IRDO"]); // satu kelompok = tombol IGD
    expect(opsi("Farmasi")).toEqual(["Semua Farmasi", "DEPO A", "DEPO B"]);
    expect(opsi("Laboratorium")).toEqual(["LABORATORIUM SENTRAL"]);
  });
  it("jenis tak dikenal hanya lewat ID ruangan (kode jenisnya akan ditolak server)", () => {
    expect(GRUP.at(-1)).toEqual({ label: "Lainnya", opsi: [{ value: "r::104020202", label: "UNIT TRANSFUSI", petugas: 1 }] });
  });
});

describe("namaLokasi", () => {
  it.each([
    [SEMUA, "semua lokasi"],
    ["k:KLINIS", "Layanan klinis"],
    ["j:2", "Gawat Darurat"],
    ["r:2:104010103", "IGD · IRDA"],
    ["r::104020202", "UNIT TRANSFUSI"],
    ["r:3:999999999", "ruangan ini"],
  ])("%s → %s", (kode, nama) => expect(namaLokasi(kode, GRUP)).toBe(nama));
});
