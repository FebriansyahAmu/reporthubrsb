import { describe, expect, it } from "vitest";
import type { BarisDaftarRapat, RapatRingkas } from "@/server/modules/komite-keperawatan/komkep.rapat.service";
import { kelompokkanRapat, saringRapat, uraiSaringRapat } from "./daftar";

const rapat = (id: string, tanggal: string, ubah: Partial<RapatRingkas> = {}): RapatRingkas => ({
  tersamar: false,
  id,
  judul: id,
  jenis: "RUTIN",
  penyelenggara: "KOMITE",
  terbatas: false,
  tanggal,
  jamMulai: "09:00",
  jamSelesai: "",
  tempat: "",
  keadaan: "TERJADWAL",
  diundang: 0,
  hadir: 0,
  ditandai: 0,
  agenda: 0,
  dokumen: 0,
  ...ubah,
});
const samar = (tanggal: string, lewat: boolean): BarisDaftarRapat => ({ tersamar: true, tanggal, jamMulai: "10:00", jamSelesai: "", lewat });
const id = (r: BarisDaftarRapat) => (r.tersamar ? `samar ${r.tanggal}` : r.id);

describe("saringRapat", () => {
  const semua = [rapat("a", "2027-01-05"), rapat("b", "2027-02-05", { jenis: "PLENO", penyelenggara: "MUTU" }), samar("2027-02-07", true)];

  it("nilai yang tidak dikenal di alamat diabaikan", () => {
    expect(uraiSaringRapat(new URLSearchParams("jenis=PLENO&penyelenggara=toString"))).toEqual({ jenis: "PLENO", penyelenggara: "" });
  });
  it("tanpa saringan semuanya tampil", () => {
    expect(saringRapat(semua, { jenis: "", penyelenggara: "" })).toHaveLength(3);
  });
  it("yang tersamar tidak ikut begitu ada saringan", () => {
    expect(saringRapat(semua, { jenis: "", penyelenggara: "MUTU" }).map(id)).toEqual(["b"]);
    expect(saringRapat(semua, { jenis: "RUTIN", penyelenggara: "" }).map(id)).toEqual(["a"]);
  });
});

describe("kelompokkanRapat", () => {
  it("yang perlu hasil terlama dulu, yang sudah lewat terbaru dulu", () => {
    const k = kelompokkanRapat(
      [
        rapat("jan", "2027-01-05", { keadaan: "SELESAI" }),
        rapat("feb", "2027-02-05", { keadaan: "PERLU_HASIL" }),
        samar("2027-02-07", true),
        rapat("mar", "2027-03-05", { keadaan: "PERLU_HASIL" }),
        rapat("apr", "2027-04-05"),
        samar("2027-04-09", false),
        rapat("mei", "2027-05-05"),
      ],
      "2027-03-10",
    );
    expect(k.perluHasil.map(id)).toEqual(["feb", "mar"]);
    expect(k.akanDatang.map(id)).toEqual(["apr", "samar 2027-04-09", "mei"]);
    expect(k.sudahLewat.map(id)).toEqual(["samar 2027-02-07", "jan"]);
  });
  it("yang dibatalkan tetap di sekitar tanggalnya", () => {
    const k = kelompokkanRapat([rapat("lalu", "2027-01-05", { keadaan: "DIBATALKAN" }), rapat("nanti", "2027-06-05", { keadaan: "DIBATALKAN" })], "2027-03-10");
    expect(k.sudahLewat.map(id)).toEqual(["lalu"]);
    expect(k.akanDatang.map(id)).toEqual(["nanti"]);
  });
});
