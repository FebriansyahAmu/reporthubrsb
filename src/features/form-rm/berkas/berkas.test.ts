import { describe, expect, it } from "vitest";
import { galatMeta, jenisDariJudul, metaBerkasSchema, namaBerkas, urlBerkas, urutkanBerkas, type BerkasPenunjang } from "./berkas";

const HARI = "2026-12-15";
const meta = (v: Partial<Record<"judul" | "jenis" | "tanggal" | "keterangan", string>> = {}) => ({
  judul: "Lembar EKG",
  jenis: "EKG",
  tanggal: HARI,
  keterangan: "",
  ...v,
});

describe("isian unggahan berkas penunjang", () => {
  it("lengkap → tanpa galat; keterangan dirapikan", () => {
    expect(galatMeta(meta(), HARI)).toEqual({});
    expect(metaBerkasSchema(HARI).parse(meta({ keterangan: "  saat\u0000 nyeri\n dada " })).keterangan).toBe("saat  nyeri  dada");
  });

  it("judul wajib, bebas diketik, bukan spasi, paling panjang 100", () => {
    expect(galatMeta(meta({ judul: " \n " }), HARI).judul).toBe("Isi judul dokumen");
    expect(galatMeta(meta({ judul: "x".repeat(101) }), HARI).judul).toBeTruthy();
    expect(metaBerkasSchema(HARI).parse(meta({ judul: " Kartu vaksin " })).judul).toBe("Kartu vaksin");
  });

  it("jenis wajib dan harus dikenal", () => {
    expect(galatMeta(meta({ jenis: "" }), HARI).jenis).toBe("Pilih jenis berkas");
    expect(galatMeta(meta({ jenis: "__proto__" }), HARI).jenis).toBeTruthy();
  });

  it("tanggal: tidak setelah hari ini, harus tanggal kalender sah", () => {
    expect(galatMeta(meta({ tanggal: "2026-12-16" }), HARI).tanggal).toMatch(/setelah hari ini/);
    expect(galatMeta(meta({ tanggal: "2026-02-30" }), HARI).tanggal).toBeTruthy();
    expect(galatMeta(meta({ tanggal: "0026-12-01" }), HARI).tanggal).toBeTruthy();
  });

  it("keterangan tidak wajib, paling panjang 200", () => {
    expect(galatMeta(meta({ jenis: "LAIN", judul: "Kartu vaksin" }), HARI)).toEqual({});
    expect(galatMeta(meta({ keterangan: "x".repeat(201) }), HARI).keterangan).toBeTruthy();
  });
});

describe("jenis ikut judul", () => {
  it("terisi dan berganti bersama judul", () => {
    expect(jenisDariJudul("", "", "Lembar EKG")).toBe("EKG");
    expect(jenisDariJudul("Lembar EKG", "EKG", "Hasil Lab di luar RS")).toBe("LAB");
    expect(jenisDariJudul("Lembar EKG", "EKG", "Hasil Radiologi")).toBe("");
    expect(jenisDariJudul("Lembar EKG", "EKG", "")).toBe("");
  });
  it("pilihan petugas tidak ditimpa", () => {
    expect(jenisDariJudul("Hasil Radiologi", "USG", "Lembar EKG")).toBe("USG");
    expect(jenisDariJudul("Lembar EKG", "RUJUKAN", "")).toBe("RUJUKAN");
  });
});

describe("daftar berkas", () => {
  it("berkas lama tanpa judul memakai nama jenisnya", () => {
    expect(namaBerkas({ judul: "Hasil Radiologi", jenis: "USG" })).toBe("Hasil Radiologi");
    expect(namaBerkas({ judul: "", jenis: "LAB" })).toBe("Hasil laboratorium");
  });
  const b = (id: string, tanggal: string, diunggahAt: string) => ({ id, tanggal, diunggahAt }) as BerkasPenunjang;
  it("urut tanggal pemeriksaan lalu waktu unggah, terbaru dulu", () => {
    const semua = [b("a", "2026-12-01", "2026-12-15T02:00:00Z"), b("b", "2026-12-15", "2026-12-15T01:00:00Z"), b("c", "2026-12-15", "2026-12-15T03:00:00Z")];
    expect(urutkanBerkas(semua).map((x) => x.id)).toEqual(["c", "b", "a"]);
  });
  it("alamat berkas", () => {
    expect(urlBerkas("x")).toBe("/api/form-rm/berkas/x");
    expect(urlBerkas("x", "unduh")).toBe("/api/form-rm/berkas/x?mode=unduh");
  });
});
