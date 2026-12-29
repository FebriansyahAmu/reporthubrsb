import { describe, expect, it } from "vitest";
import { BELUM_DITEMPATKAN, type IzinRingkas } from "./komkep.aturan";
import { jenjangDari, opsiUnitDasbor, susunDasbor, TANPA_JENJANG, uraiSaringDasbor, type DataDasbor } from "./komkep.dasbor";

const HARI_INI = "2026-12-17";
const sip = (sampai: string): IzinRingkas => ({ jenis: "SIP", nomor: `SIP/${sampai}`, terbit: null, sampai });
const IGD = { kelompok: "IGD", pelayanan: true };
const NIFAS = { kelompok: "Nifas", pelayanan: true };
const KANTOR = { kelompok: "Manajemen", pelayanan: false };
let n = 0;
const orang = (u: Partial<DataDasbor> = {}): DataDasbor => {
  n++;
  return {
    nip: null,
    profesi: "PERAWAT",
    pendidikan: "D3",
    gelarBelakang: "",
    statusKerja: "AKTIF",
    unit: IGD,
    unitRangkap: null,
    izin: [],
    hentiSip: [],
    prosesBerjalan: false,
    kepegawaian: "PPPK",
    jabatan: "Perawat Terampil",
    orang: { id: `id${n}`, nama: `Orang ${String(n).padStart(2, "0")}`, unit: "IGD" },
    ...u,
  };
};

const data: DataDasbor[] = [
  orang({ izin: [sip("2027-01-10")] }), // segera, belum diurus
  orang({ izin: [sip("2027-06-17")], prosesBerjalan: true }), // segera (tepat di ambang), diurus
  orang({ izin: [sip("2027-06-18")] }), // aktif, bulan Juni 2027 sisi "kemudian"
  orang({ izin: [sip("2031-03-01")], profesi: "BIDAN", pendidikan: "PROFESI", unit: NIFAS, jabatan: "Bidan Madya", kepegawaian: "PNS" }),
  orang({ izin: [sip("2026-10-16")], unit: NIFAS, prosesBerjalan: true }), // habis, diurus → melayani tanpa SIP
  orang({ izin: [], unit: KANTOR, jabatan: "Perawat" }), // belum ada SIP, kantor → bukan "melayani"
  orang({ izin: [sip("2027-02-01")], statusKerja: "TUGAS_BELAJAR", unit: null }), // tidak bertugas, SIP berlaku
];

describe("jenjang jabatan", () => {
  it.each([
    ["Perawat Terampil", "Terampil"],
    ["Bidan Penyelia", "Penyelia"],
    ["Perawat Ahli Pertama", "Ahli Pertama"],
    ["Perawat Ahli Muda", "Ahli Muda"],
    ["Bidan Madya", "Ahli Madya"],
    ["Perawat", TANPA_JENJANG],
    ["", TANPA_JENJANG],
  ])("%s → %s", (j, h) => expect(jenjangDari(j)).toBe(h));
});

describe("susunDasbor", () => {
  const d = susunDasbor(data, { profesi: "", unit: "" }, HARI_INI, 6, { sertakanNama: false });

  it("ringkasan sama dengan aturan status", () => {
    expect(d.total).toBe(7);
    expect(d.status).toMatchObject({ SEGERA: 2, AKTIF: 2, PENGURUSAN: 1, BELUM_ADA: 1, TIDAK_BERTUGAS: 1 });
    expect(d.segeraBelumDiurus).toBe(1);
  });

  it("24 bulan mulai bulan ini, dipecah di ambang; jumlah dalam ambang = Segera + tidak bertugas", () => {
    expect(d.berakhirPerBulan).toHaveLength(24);
    expect(d.berakhirPerBulan[0].bulan).toBe("2026-12");
    expect(d.berakhirPerBulan[23].bulan).toBe("2028-11");
    const juni = d.berakhirPerBulan.find((b) => b.bulan === "2027-06")!;
    expect(juni).toEqual({ bulan: "2027-06", dalamAmbang: 1, kemudian: 1 });
    expect(d.berakhirPerBulan.reduce((s, b) => s + b.dalamAmbang, 0)).toBe(d.status.SEGERA + 1);
  });

  it("per tahun & berakhir dalam 1/3/6/12 bulan", () => {
    expect(d.berakhirPerTahun).toEqual([
      { tahun: "2027", n: 4 },
      { tahun: "2031", n: 1 },
    ]);
    expect(d.berakhirDalam).toEqual([
      { bulan: 1, n: 1 },
      { bulan: 3, n: 1 },
      { bulan: 6, n: 2 },
      { bulan: 12, n: 3 },
    ]);
  });

  it("tanpa SIP per unit hanya unit pelayanan, dengan yang sedang diurus", () => {
    expect(d.melayaniTanpaSip).toBe(1);
    expect(d.tanpaSipPerUnit).toEqual([{ nama: "Nifas", n: 1, diurus: 1 }]);
  });

  it("komposisi menurut profesi, pendidikan, kepegawaian, jenjang", () => {
    expect(d.komposisi.profesi).toEqual([
      { kode: "PERAWAT", label: "Perawat", n: 6 },
      { kode: "BIDAN", label: "Bidan", n: 1 },
    ]);
    expect(d.komposisi.jenjang.map((j) => `${j.label}:${j.n}`)).toEqual(["Terampil:5", "Ahli Madya:1", `${TANPA_JENJANG}:1`]);
    expect(d.komposisi.kepegawaian.find((k) => k.kode === "PNS")?.n).toBe(1);
  });

  it("tanpa izin tenaga: tidak ada nama sama sekali", () => {
    expect(d.terdekat).toBeNull();
    expect(JSON.stringify(d)).not.toContain("Orang ");
  });

  it("dengan izin: paling dekat berakhir, hanya yang bertugas dan SIP berlaku", () => {
    const t = susunDasbor(data, { profesi: "", unit: "" }, HARI_INI, 6, { sertakanNama: true, batasTerdekat: 3 }).terdekat!;
    expect(t.map((x) => [x.sampai, x.sisaHari, x.diurus])).toEqual([
      ["2027-01-10", 24, false],
      ["2027-06-17", 182, true],
      ["2027-06-18", 183, false],
    ]);
  });

  it("saringan profesi & unit", () => {
    expect(susunDasbor(data, { profesi: "BIDAN", unit: "" }, HARI_INI, 6, { sertakanNama: false }).total).toBe(1);
    const nifas = susunDasbor(data, { profesi: "", unit: "Nifas" }, HARI_INI, 6, { sertakanNama: false });
    expect(nifas.total).toBe(2);
    expect(nifas.opsiUnit).toEqual(d.opsiUnit);
    expect(susunDasbor(data, { profesi: "", unit: BELUM_DITEMPATKAN }, HARI_INI, 6, { sertakanNama: false }).total).toBe(1);
  });
});

describe("opsi & saringan dari alamat", () => {
  const opsi = opsiUnitDasbor(data);
  it("unit pelayanan dulu, belum ditempatkan terakhir", () => {
    expect(opsi).toEqual(["IGD", "Nifas", "Manajemen", BELUM_DITEMPATKAN]);
  });
  it("nilai tak dikenal jatuh ke semua, termasuk nama bawaan objek", () => {
    const urai = (q: string) => uraiSaringDasbor(new URLSearchParams(q), opsi);
    expect(urai("profesi=BIDAN&unit=Nifas")).toEqual({ profesi: "BIDAN", unit: "Nifas" });
    expect(urai("profesi=constructor&unit=__proto__")).toEqual({ profesi: "", unit: "" });
    expect(urai("profesi=bidan&unit=Gudang")).toEqual({ profesi: "", unit: "" });
  });
});
