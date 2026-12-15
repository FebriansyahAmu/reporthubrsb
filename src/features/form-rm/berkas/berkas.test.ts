import { describe, expect, it } from "vitest";
import { galatMeta, metaBerkasSchema, urlBerkas, urutkanBerkas, type BerkasPenunjang } from "./berkas";

const HARI = "2026-12-15";
const meta = (v: Partial<Record<"jenis" | "tanggal" | "keterangan", string>> = {}) => ({ jenis: "EKG", tanggal: HARI, keterangan: "", ...v });

describe("isian unggahan berkas penunjang", () => {
  it("lengkap → tanpa galat; keterangan dirapikan", () => {
    expect(galatMeta(meta(), HARI)).toEqual({});
    expect(metaBerkasSchema(HARI).parse(meta({ keterangan: "  saat\u0000 nyeri\n dada " })).keterangan).toBe("saat  nyeri  dada");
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

  it("dokumen lain wajib berketerangan, bukan spasi", () => {
    expect(galatMeta(meta({ jenis: "LAIN", keterangan: "  " }), HARI).keterangan).toBeTruthy();
    expect(galatMeta(meta({ jenis: "LAIN", keterangan: "Kartu vaksin" }), HARI)).toEqual({});
    expect(galatMeta(meta({ keterangan: "x".repeat(201) }), HARI).keterangan).toBeTruthy();
  });
});

describe("daftar berkas", () => {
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
