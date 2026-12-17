import ExcelJS from "exceljs";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { BATAS } from "./komkep.constants";
import { bacaImpor, templateImpor } from "./komkep.excel";
import { KOLOM_IMPOR, periksaBaris, pisahGelar, uraiProfesi, uraiTanggal, type BarisMentah, type KonteksImpor } from "./komkep.impor";

const KOSONG: KonteksImpor = { unit: [{ id: "u1", nama: "IGD" }, { id: "u2", nama: "Kamar Operasi" }], tenaga: [], nomorIzin: [] };
const NIP_A = "199001012015012999";
const NIP_B = "199202022020121999";
const baris = (u: Partial<BarisMentah> = {}): BarisMentah => ({ baris: 2, nama: "Ns. Uji Satu, S.Kep", nip: NIP_A, profesi: "NERS", unit: "igd", ...u });
const satu = (u: Partial<BarisMentah>, k = KOSONG) => periksaBaris([baris(u)], k)[0];

describe("membaca isi sel", () => {
  it("gelar dipisah dari nama, inisial nama tidak dianggap gelar", () => {
    expect(pisahGelar("Ns. Uji A. Satu,  S.Kep")).toEqual({ depan: "Ns.", nama: "Uji A. Satu", belakang: "S.Kep" });
    expect(pisahGelar("Uji Satu, S.Kep, Ns")).toEqual({ depan: "", nama: "Uji Satu", belakang: "S.Kep, Ns" });
    expect(pisahGelar("Uji Satu A.Md.Kep")).toEqual({ depan: "", nama: "Uji Satu", belakang: "A.Md.Kep" });
    expect(pisahGelar("Nsa Uji")).toEqual({ depan: "", nama: "Nsa Uji", belakang: "" });
  });

  it("profesi dan pendidikan dari satu kolom", () => {
    expect(uraiProfesi("NERS")).toEqual({ profesi: "PERAWAT", pendidikan: "PROFESI" });
    expect(uraiProfesi("PERAWAT D III")).toEqual({ profesi: "PERAWAT", pendidikan: "D3" });
    expect(uraiProfesi("BIDAN PROFESI")).toEqual({ profesi: "BIDAN", pendidikan: "PROFESI" });
    expect(uraiProfesi("Bidan")).toEqual({ profesi: "BIDAN", pendidikan: null });
    expect(uraiProfesi("Dokter")).toBeNull();
  });

  it("tanggal Indonesia & ISO; yang tidak ada di kalender ditolak", () => {
    expect(uraiTanggal("5/1/2026")).toBe("2026-01-05");
    expect(uraiTanggal("2026-01-05")).toBe("2026-01-05");
    expect(uraiTanggal("30/02/2026")).toBeNull();
    expect(uraiTanggal("05/01/26")).toBeNull();
  });
});

describe("memeriksa baris", () => {
  it("baris lengkap → baru, kepegawaian & kelahiran terisi dari NIP", () => {
    const h = satu({ nomorSip: "440/1/SIPP/2026", sipTerbit: "05/01/2026", sipSampai: "05/01/2031", unitRangkap: "Kamar Operasi" });
    expect(h).toMatchObject({ status: "baru", catatan: [], unit: "IGD / Kamar Operasi", nama: "Ns. Uji Satu, S.Kep" });
    expect(h.data).toMatchObject({
      nama: "Uji Satu", kepegawaian: "PNS", pendidikan: "PROFESI", jenisKelamin: "P", tanggalLahir: "1990-01-01", unitId: "u1", unitRangkapId: "u2",
      sip: { terbit: "2026-01-05", sampai: "2031-01-05" }, proses: null,
    });
  });

  it("NIP janggal tetap masuk dengan catatan, kepegawaian harus diisi", () => {
    expect(satu({ nip: "1990 0101 2015 0129", kepegawaian: "PPPK Paruh Waktu" })).toMatchObject({
      status: "baru", catatan: ["NIP 16 angka, seharusnya 18."], data: { nip: "1990010120150129", kepegawaian: "PPPK_PW", tanggalLahir: null },
    });
    expect(satu({ nip: "" }).catatan[0]).toMatch(/Kepegawaian/);
  });

  it("pengurusan: SIP lama ada → perpanjangan, belum ada → baru", () => {
    expect(satu({ tahap: "Pengumpulan SKP", kendala: "Kurang 5 SKP" }).data?.proses).toEqual({ jenis: "BARU", tahap: "SKP", kendala: "Kurang 5 SKP" });
    expect(satu({ tahap: "SKP", nomorSip: "x", sipSampai: "01/01/2026" }).data?.proses?.jenis).toBe("PERPANJANGAN");
  });

  it.each([
    [{ nama: "" }, /Nama wajib/],
    [{ profesi: "Dokter" }, /Profesi/],
    [{ profesi: "Perawat" }, /Pendidikan/],
    [{ unit: "Unit Karangan" }, /belum terdaftar/],
    [{ unit: "", unitRangkap: "IGD" }, /tanpa unit utama/],
    [{ nomorSip: "x" }, /berlaku sampai/],
    [{ sipSampai: "01/01/2030" }, /tanpa nomor SIP/],
    [{ nomorSip: "x", sipTerbit: "01/01/2030", sipSampai: "01/01/2030" }, /sebelum tanggal terbit/],
    [{ nomorSip: "x", sipSampai: "besok" }, /tidak terbaca/],
    [{ tahap: "Entah" }, /Tahap/],
    [{ kendala: "x" }, /tanpa tahap/],
    [{ jabatan: "j".repeat(BATAS.jabatan + 1) }, /terlalu panjang/],
  ] as [Partial<BarisMentah>, RegExp][])("%o → galat", (u, pola) => {
    const h = satu(u);
    expect(h).toMatchObject({ status: "galat", data: null });
    expect(h.catatan.join(" ")).toMatch(pola);
  });

  it("impor ulang: orang yang sudah ada dilewati, lewat NIP atau nama bila NIP-nya tak bisa dipegang", () => {
    const k = (nama: string, nip: string | null, dihapus = false): KonteksImpor => ({ ...KOSONG, tenaga: [{ nama, nip, dihapus }] });
    expect(satu({}, k("Nama Lain", NIP_A)).status).toBe("ada");
    expect(satu({ nip: "", kepegawaian: "PPPK" }, k("UJI  SATU", null)).status).toBe("ada");
    expect(satu({}, k("Uji Satu", "19900101")).status).toBe("ada");
    expect(satu({}, k("Uji Satu", NIP_A, true)).catatan[0]).toMatch(/Pulihkan/);
    // Dua orang senama dengan NIP sah yang berbeda = dua orang.
    expect(satu({}, k("Uji Satu", NIP_B))).toMatchObject({ status: "baru", catatan: [expect.stringMatching(/sama dengan orang lain/)] });
  });

  it("kembar di dalam berkas & nomor SIP terpakai → galat", () => {
    const SIP = { nomorSip: "440/1", sipSampai: "01/01/2030" };
    const dua = (b: Partial<BarisMentah>, a: Partial<BarisMentah> = {}) => periksaBaris([baris(a), baris({ baris: 3, ...b })], KOSONG)[1];
    expect(dua({ nama: "Uji Dua" }).catatan).toEqual(["NIP sama dengan baris 2."]);
    expect(dua({ nip: "", kepegawaian: "PNS" }).catatan).toEqual(["Nama sama dengan baris 2."]);
    expect(dua({ nip: NIP_B }).status).toBe("baru");
    expect(dua({ nip: NIP_B, nama: "Uji Dua", ...SIP }, SIP).catatan).toEqual(["Nomor SIP sama dengan baris 2."]);
    expect(satu({ ...SIP }, { ...KOSONG, nomorIzin: [{ jenis: "SIP", nomor: "440/1" }] }).catatan).toEqual(["Nomor SIP sudah dipakai orang lain."]);
  });
});

describe("berkas Excel", () => {
  const tulis = async (isi: ExcelJS.CellValue[][]) => {
    const wb = new ExcelJS.Workbook();
    wb.addWorksheet("x").addRows(isi);
    return Buffer.from(await wb.xlsx.writeBuffer());
  };

  it("template terbaca kembali: semua kolom dikenali, baris contoh dilewati", async () => {
    const t = await templateImpor(["IGD"]);
    expect(await bacaImpor(t)).toEqual({ galat: expect.stringMatching(/Belum ada baris data/) });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(t as unknown as ArrayBuffer);
    wb.worksheets[0].addRow(KOLOM_IMPOR.map((k) => `isi ${k.kunci}`));
    const h = await bacaImpor(Buffer.from(await wb.xlsx.writeBuffer()));
    expect(h).toEqual({ baris: [{ baris: 3, ...Object.fromEntries(KOLOM_IMPOR.map((k) => [k.kunci, `isi ${k.kunci}`])) }] });
  });

  it("judul kolom boleh di bawah kop & memakai nama lain; sel tanggal Excel menjadi ISO", async () => {
    const h = await bacaImpor(
      await tulis([["DAFTAR SIP"], [], ["No", "NAMA", "Profesi", "TAT"], [1, "Uji Satu", "Ners", new Date(Date.UTC(2030, 0, 5))], [], ["", ""]]),
    );
    expect(h).toEqual({ baris: [{ baris: 4, nama: "Uji Satu", profesi: "Ners", sipSampai: "2030-01-05" }] });
  });

  it("bukan Excel, tanpa kolom wajib, dan NIP bertipe angka → pesan yang menjelaskan", async () => {
    expect(await bacaImpor(Buffer.from("bukan excel"))).toEqual({ galat: expect.stringMatching(/\.xlsx/) });
    expect(await bacaImpor(await tulis([["Nama"], ["Uji"]]))).toEqual({ galat: expect.stringMatching(/Kolom Profesi/) });
    expect(await bacaImpor(await tulis([["Entah"], ["Uji"]]))).toEqual({ galat: expect.stringMatching(/Kolom Nama dan Profesi/) });
    expect(await bacaImpor(await tulis([["Nama", "Profesi", "NIP"], ["Uji", "Ners", 199001012015012992]]))).toEqual({ galat: expect.stringMatching(/format kolom NIP/) });
  });
});
