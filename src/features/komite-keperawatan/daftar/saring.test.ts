import { describe, expect, it } from "vitest";
import { hitungStatus, mulaiPerpanjang, tambahHari } from "@/server/modules/komite-keperawatan/komkep.aturan";
import type { BarisTenaga } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { bulanPenuh, inisial, masaTerpakai, sisaWaktu } from "../tampilan";
import {
  cocokCari,
  deretHalaman,
  keQuery,
  opsiDisiplin,
  pintasanBerakhir,
  SARING_BAWAAN,
  saringTenaga,
  susunOpsiUnit,
  tahunBerakhir,
  TANPA_UNIT,
  tautanDaftar,
  uraiSaring,
  type SaringTenaga,
} from "./saring";

// Semua orang, NIP, dan nomor SIP di berkas ini karangan.
const IGD = { id: "u1", nama: "IGD", kelompok: "IGD" };
const RANAP = { id: "u2", nama: "Rawat Inap", kelompok: "Rawat Inap" };
const ICU = { id: "u3", nama: "ICU", kelompok: "Rawat Inap" };
const POLI = { id: "u4", nama: "Poli Contoh", kelompok: "Poliklinik" };
const UNIT = [IGD, RANAP, ICU, POLI];
const URUTAN_UNIT = new Map(UNIT.map((u, i) => [u.id, i]));

const orang = (id: string, o: Partial<BarisTenaga> = {}): BarisTenaga => ({
  id,
  nama: `CONTOH ${id.toUpperCase()}, A.Md.Kep`,
  nip: null,
  jabatan: "Perawat Terampil",
  profesi: "PERAWAT",
  kepegawaian: "PNS",
  statusKerja: "AKTIF",
  unit: IGD,
  rangkap: null,
  status: "AKTIF",
  sip: { nomor: `503/SIP-${id}/2025`, terbit: "2025-01-01", sampai: "2030-01-01" },
  sisaHari: 1000,
  tahap: null,
  melayaniTanpaSip: false,
  dihentikan: false,
  temuan: [],
  ...o,
});

const A = orang("a", { nip: "199001012015012999" });
const B = orang("b", { status: "SEGERA", sip: { nomor: "S-B", terbit: null, sampai: "2027-01-10" }, unit: RANAP, profesi: "BIDAN" });
const C = orang("c", { status: "PENGURUSAN", sip: null, tahap: "SKP", melayaniTanpaSip: true, unit: RANAP, kepegawaian: "PPPK" });
const D = orang("d", { status: "BELUM_ADA", sip: null, unit: null, temuan: ["UNIT", "STR"] });
const E = orang("e", { rangkap: ICU, sip: { nomor: "S-E", terbit: null, sampai: "2027-03-01" } });
const F = orang("f", { status: "TIDAK_BERTUGAS", sip: null, unit: null, statusKerja: "TUGAS_BELAJAR" });
const SEMUA = [A, B, C, D, E, F];

const saring = (s: Partial<SaringTenaga> = {}, cari = "") => saringTenaga(SEMUA, { ...SARING_BAWAAN, ...s }, cari, URUTAN_UNIT);
const id = (s?: Partial<SaringTenaga>, cari?: string) => saring(s, cari).baris.map((b) => b.id).join("");

describe("saringan daftar tenaga", () => {
  it("tanpa saringan: semua, urut seperti yang diberikan", () => {
    expect(id()).toBe("abcdef");
    expect(saring().jumlah).toEqual({ SEMUA: 6, AKTIF: 2, SEGERA: 1, PENGURUSAN: 1, KEDALUWARSA: 0, BELUM_ADA: 1, TIDAK_BERLAKU: 0, TIDAK_BERTUGAS: 1 });
  });

  it("jumlah tiap status mengikuti saringan lain, tetapi tidak mengikuti status terpilih", () => {
    const h = saring({ unit: "Rawat Inap", status: "SEGERA" });
    expect(h.baris.map((b) => b.id)).toEqual(["b"]);
    expect(h.jumlah).toMatchObject({ SEMUA: 3, AKTIF: 1, SEGERA: 1, PENGURUSAN: 1, BELUM_ADA: 0 });
  });

  it("unit: ID atau kelompok, termasuk yang merangkap; belum ditempatkan hanya yang bertugas", () => {
    expect(id({ unit: "Rawat Inap" })).toBe("bce");
    expect(saring({ unit: "Rawat Inap" }).merangkap).toBe(1);
    expect(id({ unit: ICU.id })).toBe("e");
    expect(id({ unit: "IGD" })).toBe("ae");
    expect(saring({ unit: "IGD" }).merangkap).toBe(0);
    expect(id({ unit: TANPA_UNIT })).toBe("d");
  });

  it("rentang berakhir inklusif; yang tanpa SIP tidak ikut", () => {
    expect(id({ dari: "2027-01-10", sampai: "2027-03-01" })).toBe("be");
    expect(id({ dari: "2027-01-11" })).toBe("ae");
    expect(id({ sampai: "2027-02-28" })).toBe("b");
  });

  it("perlu perhatian", () => {
    expect(id({ perhatian: "TANPA_SIP" })).toBe("c");
    expect(id({ perhatian: "DIURUS" })).toBe("c");
    expect(id({ perhatian: "BELUM_DIURUS" })).toBe("bd");
    expect(id({ perhatian: "STR" })).toBe("d");
  });

  it("profesi & kepegawaian digabung dengan saringan lain", () => {
    expect(id({ profesi: "BIDAN" })).toBe("b");
    expect(id({ kepegawaian: "PPPK", unit: "Rawat Inap" })).toBe("c");
    expect(id({ kepegawaian: "PPPK", profesi: "BIDAN" })).toBe("");
  });

  it("urutan: berakhir terdekat dulu dan yang tanpa SIP di belakang; unit mengikuti urutan unit", () => {
    expect(id({ urut: "berakhir" })).toBe("beacdf");
    expect(id({ urut: "unit" })).toBe("aebcdf");
    expect(SEMUA.map((b) => b.id).join("")).toBe("abcdef");
  });

  it("arah turun membalik urutan; yang tanpa SIP atau tanpa unit tetap di belakang", () => {
    expect(id({ arah: "turun" })).toBe("fedcba");
    expect(id({ urut: "berakhir", arah: "turun" })).toBe("aebcdf");
    expect(id({ urut: "unit", arah: "turun" })).toBe("bcaedf");
    expect(SEMUA.map((b) => b.id).join("")).toBe("abcdef");
  });

  it("cari: semua kata, huruf besar/kecil bebas, NIP berspasi, nomor SIP", () => {
    expect(id({}, "  md.kep CONTOH b ")).toBe("b");
    expect(id({}, "19900101 201501")).toBe("a");
    expect(cocokCari(A, "1990 0101")).toBe(true);
    expect(cocokCari(D, "1990 0101")).toBe(false);
    expect(id({}, "sip-a")).toBe("a");
    expect(id({}, "tidakada")).toBe("");
  });
});

describe("saringan disiplin dan SIP yang dihentikan", () => {
  const X = orang("x", { disiplin: { keadaan: "BERLAKU", tanggal: "2027-03-12", tahun: [2026, 2024] } });
  const Y = orang("y", { disiplin: { keadaan: "PERNAH", tanggal: null, tahun: [2025] } });
  const Z = orang("z", { status: "TIDAK_BERLAKU", dihentikan: true, melayaniTanpaSip: true });
  const cari = (s: Partial<SaringTenaga>) =>
    saringTenaga([X, Y, Z], { ...SARING_BAWAAN, ...s }, "", URUTAN_UNIT).baris.map((b) => b.id).join("");

  it("sedang menjalani, pernah, belum pernah, dan tahun keputusan", () => {
    expect(cari({ disiplin: "BERLAKU" })).toBe("x");
    expect(cari({ disiplin: "PERNAH" })).toBe("xy");
    expect(cari({ disiplin: "BELUM" })).toBe("z");
    expect(cari({ disiplin: "2024" })).toBe("x");
    expect(cari({ disiplin: "2025" })).toBe("y");
  });
  it("pilihan tahun diambil dari catatan yang ada", () => {
    expect(opsiDisiplin([X, Y, Z]).map((g) => g.opsi.map((o) => o.value))).toEqual([["BERLAKU", "PERNAH", "BELUM"], ["2026", "2025", "2024"]]);
    expect(opsiDisiplin([Z])).toHaveLength(1);
  });
  it("SIP yang dihentikan tidak ikut di rentang berakhir, tetapi ikut di Melayani tanpa SIP", () => {
    expect(cari({ dari: "2030-01-01", sampai: "2030-12-31" })).toBe("xy");
    expect(cari({ perhatian: "TANPA_SIP" })).toBe("z");
    expect(cari({ perhatian: "BELUM_DIURUS" })).toBe("");
  });
});

describe("saringan di alamat halaman", () => {
  const sah = new Set(["Rawat Inap", ICU.id, TANPA_UNIT]);
  const urai = (q: string) => uraiSaring(new URLSearchParams(q), sah, new Set(["BERLAKU", "2026"]));

  it("bolak-balik tanpa kehilangan isi; nilai bawaan tidak ditulis", () => {
    const s: SaringTenaga = {
      status: "SEGERA",
      profesi: "BIDAN",
      unit: "Rawat Inap",
      kepegawaian: "PPPK_PW",
      disiplin: "2026",
      dari: "2027-01-01",
      sampai: "2027-12-31",
      perhatian: "BELUM_DIURUS",
      urut: "berakhir",
      arah: "turun",
      hal: 2,
    };
    expect(urai(keQuery(s))).toEqual(s);
    expect(keQuery(SARING_BAWAAN)).toBe("");
    expect(tautanDaftar({})).toBe("/komite-keperawatan/tenaga");
    expect(tautanDaftar({ unit: "Rawat Inap" })).toBe("/komite-keperawatan/tenaga?unit=Rawat+Inap");
  });

  it("nilai rusak atau tidak dikenal jatuh ke bawaan", () => {
    expect(urai("status=x&profesi=toString&unit=hapus&kepegawaian=&dari=2027-02-30&sampai=1&perhatian=__proto__&urut=z&arah=naik2&hal=-1")).toEqual(SARING_BAWAAN);
    expect(urai("hal=1.5").hal).toBe(1);
  });

  it("saringan disiplin di alamat diabaikan bagi yang tidak berizin", () => {
    expect(urai("disiplin=BERLAKU").disiplin).toBe("BERLAKU");
    expect(urai("disiplin=2019").disiplin).toBe("");
    expect(uraiSaring(new URLSearchParams("disiplin=BERLAKU"), sah)).toEqual(SARING_BAWAAN);
  });
});

describe("pilihan saringan", () => {
  it("unit: hanya yang ada orangnya, kelompok berisi beberapa unit mendapat pilihan Semua", () => {
    expect(susunOpsiUnit(UNIT, SEMUA)).toEqual([
      { kelompok: "IGD", opsi: [{ value: "IGD", label: "IGD" }] },
      {
        kelompok: "Rawat Inap",
        opsi: [
          { value: "Rawat Inap", label: "Semua Rawat Inap" },
          { value: "u2", label: "Rawat Inap" },
          { value: "u3", label: "ICU" },
        ],
      },
    ]);
  });

  it("pintasan 6 bulan = syarat status Segera berakhir; tahun diambil dari data", () => {
    const p = pintasanBerakhir("2026-12-17", tahunBerakhir(SEMUA));
    expect(p.find((x) => x.label === "6 bulan ke depan")).toEqual({ label: "6 bulan ke depan", dari: "2026-12-17", sampai: "2027-06-17" });
    expect(p[0]).toEqual({ label: "Sudah lewat", dari: "", sampai: "2026-12-16" });
    expect(p.slice(4).map((x) => x.label)).toEqual(["2027", "2030"]);
  });
});

describe("nomor halaman", () => {
  it.each([
    [1, 1, [1]],
    [3, 7, [1, 2, 3, 4, 5, 6, 7]],
    [4, 9, [1, 2, 3, 4, 5, null, 9]],
    [5, 9, [1, null, 4, 5, 6, null, 9]],
    [6, 9, [1, null, 5, 6, 7, 8, 9]],
  ])("halaman %i dari %i", (hal, jumlah, deret) => expect(deretHalaman(hal, jumlah)).toEqual(deret));
});

describe("waktu yang dibaca pengguna", () => {
  it.each([
    ["2026-12-17", "Hari terakhir"],
    ["2026-12-18", "1 hari lagi"],
    ["2027-02-14", "59 hari lagi"],
    ["2027-02-17", "2 bulan lagi"],
    ["2027-06-16", "5 bulan lagi"],
    ["2027-12-17", "1 tahun lagi"],
    ["2030-02-20", "3 tahun 2 bulan lagi"],
    ["2026-12-16", "Lewat 1 hari"],
    ["2026-10-16", "Lewat 2 bulan"],
    ["2025-10-16", "Lewat 1 tahun 2 bulan"],
  ])("berakhir %s → %s", (sampai, teks) => expect(sisaWaktu("2026-12-17", sampai)).toBe(teks));

  it("masa terpakai: 0 saat terbit, 1 saat berakhir dan sesudahnya, null tanpa tanggal terbit", () => {
    expect(masaTerpakai("2026-01-01", "2026-01-11", "2026-01-06")).toBe(0.5);
    expect(masaTerpakai("2026-01-01", "2026-01-11", "2025-12-01")).toBe(0);
    expect(masaTerpakai("2026-01-01", "2026-01-11", "2027-01-01")).toBe(1);
    expect(masaTerpakai(null, "2026-01-11", "2026-01-01")).toBeNull();
    expect(masaTerpakai("2026-01-11", "2026-01-11", "2026-01-11")).toBeNull();
  });

  it("inisial tanpa gelar", () => {
    expect(inisial("Ns. Rina contoh Karangan, S.Kep")).toBe("RC");
    expect(inisial("M. Contoh")).toBe("MC");
    expect(inisial("SULASTRI")).toBe("S");
  });

  it("bulan penuh mengikuti akhir bulan yang dijepit", () => {
    expect(bulanPenuh("2026-08-31", "2027-02-28")).toBe(6);
    expect(bulanPenuh("2026-01-15", "2026-02-14")).toBe(0);
  });

  it("awal masa perpanjangan = hari pertama status Segera berakhir", () => {
    const status = (sampai: string, hari: string) =>
      hitungStatus(
        {
          nip: null,
          profesi: "PERAWAT",
          pendidikan: "D3",
          gelarBelakang: "",
          statusKerja: "AKTIF",
          unit: null,
          unitRangkap: null,
          izin: [{ jenis: "SIP", nomor: "x", terbit: null, sampai }],
          hentiSip: [],
          prosesBerjalan: false,
        },
        hari,
        6,
      ).status;
    for (const sampai of ["2027-06-17", "2027-08-31", "2027-08-29", "2028-02-29", "2027-03-31"]) {
      const mulai = mulaiPerpanjang(sampai, 6);
      expect([sampai, status(sampai, mulai), status(sampai, tambahHari(mulai, -1))]).toEqual([sampai, "SEGERA", "AKTIF"]);
    }
  });
});
