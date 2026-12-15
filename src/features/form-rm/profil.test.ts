import { describe, expect, it } from "vitest";
import { formBerikutnya, hitungPerStatus, jangkarForm, statusBerulang } from "./profil";

describe("statusBerulang", () => {
  it("belum ada isian → KOSONG", () => {
    expect(statusBerulang([])).toBe("KOSONG");
  });

  it("ada satu draf di antara final → DRAF (kartu kuning sampai semua difinalkan)", () => {
    expect(statusBerulang([{ status: "FINAL" }, { status: "DRAF" }, { status: "FINAL" }])).toBe("DRAF");
  });

  it("semua final → FINAL", () => {
    expect(statusBerulang([{ status: "FINAL" }, { status: "FINAL" }])).toBe("FINAL");
  });

  it("BATAL diabaikan: final + batal → FINAL, batal saja → KOSONG", () => {
    expect(statusBerulang([{ status: "FINAL" }, { status: "BATAL" }])).toBe("FINAL");
    expect(statusBerulang([{ status: "BATAL" }])).toBe("KOSONG");
  });
});

describe("hitungPerStatus", () => {
  it("menghitung tiap status, nol untuk yang tak ada", () => {
    expect(hitungPerStatus([{ status: "DRAF" }, { status: "DRAF" }, { status: "FINAL" }])).toEqual({ KOSONG: 0, DRAF: 2, FINAL: 1 });
    expect(hitungPerStatus([])).toEqual({ KOSONG: 0, DRAF: 0, FINAL: 0 });
  });
});

describe("jangkarForm", () => {
  it("id jangkar kartu tetap (dipakai tautan lama #form-RM.22)", () => {
    expect(jangkarForm("RM.22")).toBe("form-RM.22");
  });
});

describe("formBerikutnya", () => {
  const f = (kode: string, status: "KOSONG" | "DRAF" | "FINAL", wajib = true, bolehBuat = true) => ({ kode, status, wajib, bolehBuat });

  it("draf wajib lebih dulu daripada wajib yang belum diisi", () => {
    expect(formBerikutnya([f("A", "KOSONG"), f("B", "DRAF"), f("C", "DRAF", false)])?.kode).toBe("B");
  });

  it("wajib yang tak boleh dibuat dilewati", () => {
    expect(formBerikutnya([f("A", "KOSONG", true, false), f("B", "KOSONG")])?.kode).toBe("B");
    expect(formBerikutnya([f("A", "KOSONG", true, false)])).toBeNull();
  });

  it("draf tidak wajib menyusul; tidak wajib yang kosong tak pernah disarankan", () => {
    expect(formBerikutnya([f("A", "FINAL"), f("B", "KOSONG", false), f("C", "DRAF", false)])?.kode).toBe("C");
    expect(formBerikutnya([f("A", "FINAL"), f("B", "KOSONG", false)])).toBeNull();
  });
});
