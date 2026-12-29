import { describe, expect, it } from "vitest";
import {
  adaFilterLokasi,
  cocokkanPenugasan,
  diLokasi,
  petugasDitugaskan,
  pohonLokasi,
  type PenugasanRow,
  type RuangMaster,
} from "./petugas.penugasan";
import { hitungSkor, type MetrikPetugas } from "./skor";

const ruang = (id: string, nama: string, jenis: number | null, grupNama: string, aktif = true): RuangMaster => ({
  id,
  nama,
  jenis,
  grupId: id.slice(0, 7),
  grupNama,
  aktif,
});
const RUANGAN = new Map(
  [
    ruang("104010101", "NON BEDAH", 2, "GAWAT DARURAT"),
    ruang("104010103", "IRDA", 2, "GAWAT DARURAT"),
    ruang("104030101", "INTERNA KELAS 1", 3, "INTERNA"),
    ruang("104030103", "INTERNA KELAS 3", 3, "INTERNA"),
    ruang("104030203", "ANAK KELAS 3", 3, "ANAK"),
    ruang("104020101", "KLINIK MATA", 1, "KLINIK"),
    ruang("104020201", "UNIT RADIOLOGI", 5, "UNIT"),
    ruang("104020202", "UNIT TRANSFUSI", 0, "UNIT"),
    ruang("104030199", "INTERNA LAMA", 3, "INTERNA", false),
  ].map((r) => [r.id, r]),
);
const row = (perawat: string, ruangan: string, akun: string | null = `1${perawat}`): PenugasanRow => ({ perawat, ruangan, akun });

describe("diLokasi", () => {
  const igd = { id: "104010103", jenis: 2 };
  it("sama artinya dengan saringan kueri: jenis, kelompok jenis, prefiks ruangan", () => {
    expect(diLokasi(igd, {})).toBe(true);
    expect(diLokasi(igd, { jenis: 2 })).toBe(true);
    expect(diLokasi(igd, { jenis: 3 })).toBe(false);
    expect(diLokasi(igd, { jenisIn: [1, 2, 3] })).toBe(true);
    expect(diLokasi({ id: "104020202", jenis: null }, { jenisIn: [1, 2, 3] })).toBe(false);
    expect(diLokasi(igd, { jenis: 2, ruangan: "1040101" })).toBe(true);
    expect(diLokasi(igd, { ruangan: "104010101" })).toBe(false);
  });
  it("`jenis` mengalahkan kelompok", () => {
    expect(diLokasi(igd, { jenis: 3, jenisIn: [2] })).toBe(false);
  });
  it("mengenali saringan kosong", () => {
    expect(adaFilterLokasi({})).toBe(false);
    expect(adaFilterLokasi({ jenisIn: [] })).toBe(false);
    expect(adaFilterLokasi({ ruangan: "1040101" })).toBe(true);
  });
});

describe("petugasDitugaskan", () => {
  const rows = [row("1", "104010101"), row("1", "104010103"), row("2", "104030103"), row("3", "104030199"), row("4", "999999999")];

  it("satu orang di beberapa ruang dihitung sekali dengan semua ruang tugasnya", () => {
    expect(petugasDitugaskan(rows, RUANGAN, { jenis: 2 })).toEqual([{ perawat: "1", ruang: ["IRDA", "NON BEDAH"], akun: ["11"] }]);
  });
  it("hanya ruang di lokasi terpilih yang disebut", () => {
    expect(petugasDitugaskan(rows, RUANGAN, { ruangan: "104010103" })[0].ruang).toEqual(["IRDA"]);
  });
  it("ruangan nonaktif atau tidak dikenal tidak ikut", () => {
    expect(petugasDitugaskan(rows, RUANGAN, {}).map((o) => o.perawat)).toEqual(["1", "2"]);
  });
});

describe("cocokkanPenugasan", () => {
  it("yang ditugaskan tetapi tidak menginput tetap masuk daftar", () => {
    const orang = petugasDitugaskan([row("1", "104010101"), row("2", "104010103")], RUANGAN, { jenis: 2 });
    const h = cocokkanPenugasan(orang, new Set(["11", "77"]));
    expect(h.tanpaInput).toEqual(["12"]);
    expect(h.ruangTugas.get("11")).toEqual(["NON BEDAH"]);
    expect(h.ruangTugas.get("12")).toEqual(["IRDA"]);
    expect(h.ruangTugas.has("77")).toBe(false); // menginput di sini, tetapi tidak ditugaskan
  });
  it("akun ganda: salah satu menginput = orangnya sudah menginput", () => {
    const orang = petugasDitugaskan([row("1", "104010101", "20"), row("1", "104010101", "9")], RUANGAN, {});
    expect(cocokkanPenugasan(orang, new Set(["20"])).tanpaInput).toEqual([]);
    expect(cocokkanPenugasan(orang, new Set()).tanpaInput).toEqual(["9"]); // satu baris, bukan dua
  });
  it("tanpa akun aktif dihitung terpisah", () => {
    const orang = petugasDitugaskan([row("1", "104010101", null)], RUANGAN, {});
    expect(cocokkanPenugasan(orang, new Set())).toMatchObject({ tanpaInput: [], tanpaAkun: 1 });
  });
});

describe("pohonLokasi", () => {
  const pohon = pohonLokasi(RUANGAN, [row("1", "104030101"), row("1", "104030103"), row("2", "104030103")]);

  it("memuat ruangan aktif walau tanpa kunjungan maupun penugasan, urut RI · IGD · RJ · penunjang · lainnya", () => {
    expect(pohon.map((j) => j.label)).toEqual(["Rawat Inap", "Gawat Darurat", "Rawat Jalan", "Radiologi", "Lainnya"]);
    expect(pohon[0].grup.flatMap((g) => g.ruang.map((r) => r.nama))).toEqual(["ANAK KELAS 3", "INTERNA KELAS 1", "INTERNA KELAS 3"]);
  });
  it("orang yang bertugas di dua ruang tidak dihitung dua kali di kelompok & jenisnya", () => {
    const interna = pohon[0].grup.find((g) => g.nama === "INTERNA")!;
    expect(interna.ruang.map((r) => r.petugas)).toEqual([1, 2]);
    expect(interna.petugas).toBe(2);
    expect(pohon[0].petugas).toBe(2);
  });
  it("jenis yang tidak dikenal masuk Lainnya tanpa kode jenis", () => {
    expect(pohon.at(-1)).toMatchObject({ jenis: null, grup: [{ ruang: [{ nama: "UNIT TRANSFUSI" }] }] });
  });
});

describe("skor petugas tanpa input", () => {
  const metrik = (id: string, klinis: number, hariAktif: number): MetrikPetugas => ({
    id,
    profesi: 6,
    perKategori: { ASESMEN: 0, CPPT: klinis, TTV: 0, DIAGNOSIS: 0, TINDAKAN: 0 },
    klinis,
    cpptKeperawatan: klinis,
    cpptDokter: 0,
    tarif: 0,
    batal: 0,
    ttv: 0,
    ttvTerlambat: 0,
    ttvTakWajar: 0,
    hariAktif,
    pasien: hariAktif,
    riHariPasien: 0,
    riShift: 0,
    riVisite: 0,
  });
  const aktif = [metrik("a", 100, 10), metrik("b", 50, 10), metrik("c", 20, 10)];

  it("tidak dinilai, dan skor rekannya tidak berubah", () => {
    const tanpa = hitungSkor(aktif);
    const dengan = hitungSkor([...aktif, metrik("x", 0, 0), metrik("y", 0, 0)]);
    expect(dengan.slice(0, 3)).toEqual(tanpa);
    expect(dengan[3]).toMatchObject({ dinilai: false, alasan: "Belum ada input", skor: null, band: null, peringkat: null });
  });
  it("sedikit input tetap memakai alasan semula", () => {
    expect(hitungSkor([metrik("z", 4, 1)])[0].alasan).toBe("Aktif < 3 hari dinas");
  });
});
