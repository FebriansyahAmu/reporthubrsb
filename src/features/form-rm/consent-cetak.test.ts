import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ConsentForm, FormRmHeader } from "@/server/modules/form-rm/form-rm.types";
import { ConsentDocument } from "./ConsentDocument";
import { emptyConsentForm } from "./consent.constants";

const header: FormRmHeader = {
  nopen: "1",
  norm: "1",
  nama: "PASIEN CONTOH",
  jenisKelamin: "—",
  tanggalLahir: null,
  umur: null,
  ruang: "—",
  masuk: "2026-12-22T00:00:00.000Z",
  nik: "",
};

const cetak = (jk: string, data: Partial<ConsentForm> = {}) =>
  renderToStaticMarkup(
    createElement(ConsentDocument, { header: { ...header, jenisKelamin: jk }, data: { ...emptyConsentForm(), ...data } }),
  );
const teks = (html: string, kelas: string) =>
  [...html.matchAll(new RegExp(`<span class="${kelas}">([^<]*)</span>`, "g"))].map((m) => m[1]);

describe("cetak RM.03: pilihan dicoret yang tidak berlaku", () => {
  it("jenis kelamin pasien & penanggung jawab", () => {
    const html = cetak("Perempuan", { pjJenisKelamin: "Laki-Laki" });
    expect(teks(html, "gc-pick")).toEqual(["P", "L"]);
    expect(teks(html, "gc-strike")).toEqual(["L", "P"]);
  });

  it("keinginan privasi", () => {
    expect(teks(cetak("—", { izinPrivasi: "Mengijinkan" }), "gc-strike")).toEqual(["tidak mengijinkan"]);
    expect(teks(cetak("—", { izinPrivasi: "Tidak Mengijinkan" }), "gc-strike")).toEqual(["mengijinkan"]);
  });

  it("belum dipilih → tidak ada yang dicoret", () => {
    expect(teks(cetak("—"), "gc-strike")).toEqual([]);
  });

  it("kelas pilihan benar-benar punya gaya cetak (dulu hilang → coretan tak tampak)", () => {
    const html = cetak("Perempuan");
    expect(html).toMatch(/\.gc-strike\s*\{[^}]*line-through/);
    expect(html).toMatch(/\.gc-pick\s*\{[^}]*font-weight/);
  });
});
