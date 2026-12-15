import { describe, expect, it } from "vitest";
import {
  berubahSetelahTtd,
  cekTtdBukti,
  emptyBuktiForm,
  hariRawatBukti,
  hariTanggal,
  keadaanKeluarBukti,
  kekuranganBukti,
  LANGKAH_BUKTI,
  masihDilayani,
  perTanggal,
  pilihanKeadaan,
  pisahWaktuBukti,
  saringTindakan,
  statusLangkahBukti,
  tujuanBukti,
  uraiRencana,
  type BuktiData,
  type TindakanBukti,
} from "./bukti.constants";
import { definisiForm } from "./registry";
import { buktiFormSchema } from "./skema";

const ttd = `data:image/png;base64,${"A".repeat(40)}`;
const t = (o: Partial<TindakanBukti>): TindakanBukti => ({
  id: "1",
  waktu: "2026-12-14T08:30",
  nama: "Pemasangan infus",
  ruang: "INTERNA",
  petugas: "Ns. Uji, S.Kep",
  ...o,
});
const lengkap = (): BuktiData => ({
  ...emptyBuktiForm(),
  perawatan: [{ ruang: "INTERNA", ruanganId: "101020201", kelas: "Kelas III", masuk: "2026-12-12T10:00", keluar: "2026-12-14T09:00", dpjp: "dr. Uji" }],
  tindakan: [t({})],
  pesertaNama: "PASIEN UJI",
  pesertaTtd: ttd,
  pesertaJumlah: "1",
  tanggalTerima: "2026-12-14",
  kepalaNama: "Ns. Kepala",
  kepalaTtd: ttd,
});

describe("waktu & lama rawat", () => {
  it("memisah tanggal & jam; nilai rusak → kosong", () => {
    expect(pisahWaktuBukti("2026-12-15T10:05")).toEqual({ ymd: "2026-12-15", tanggal: "15-12-2026", jam: "10.05" });
    expect(pisahWaktuBukti("0000")).toEqual({ ymd: "", tanggal: "", jam: "" });
    expect(hariTanggal("2026-12-15")).toBe("Selasa, 15 Desember 2026");
    expect(hariTanggal("")).toBe("");
  });

  it("hari rawat = selisih tanggal per ruang; pindah di hari yang sama tak menambah hari; minimal 1 per episode", () => {
    const h = (...legs: [string, string][]) => hariRawatBukti(legs.map(([masuk, keluar]) => ({ masuk, keluar })));
    expect(h(["2026-12-12T23:50", "2026-12-14T00:10"])).toEqual(["2"]);
    expect(h(["2026-12-12T08:00", "2026-12-12T20:00"])).toEqual(["1"]);
    expect(h(["2026-12-30T08:00", "2027-01-02T08:00"])).toEqual(["3"]);
    expect(h(["2026-12-04T06:49", "2026-12-04T20:56"], ["2026-12-04T20:56", "2026-12-09T17:20"])).toEqual(["0", "5"]);
    expect(h(["2026-12-04T06:49", "2026-12-04T08:00"], ["2026-12-04T08:00", "2026-12-04T17:20"])).toEqual(["0", "1"]);
    expect(h(["2026-12-04T06:49", "2026-12-04T20:56"], ["2026-12-04T20:56", ""])).toEqual(["0", ""]);
    expect(h()).toEqual([]);
  });
});

describe("keadaan keluar", () => {
  it("padanan pasti → pilihan kertas; lainnya memakai istilah SIMRS", () => {
    expect(keadaanKeluarBukti(6, 2, "Membaik")).toBe("Meninggal");
    expect(keadaanKeluarBukti(1, 5, "Meninggal > 48 jam")).toBe("Meninggal");
    expect(keadaanKeluarBukti(2, 3, "Belum Sembuh")).toBe("Paksa Pulang");
    expect(keadaanKeluarBukti(3, 2, "Membaik")).toBe("Dirujuk");
    expect(keadaanKeluarBukti(8, 2, "Membaik")).toBe("Lanjut Rawat Inap");
    expect(keadaanKeluarBukti(1, 1, "Sembuh")).toBe("Sembuh");
    expect(keadaanKeluarBukti(1, 2, " Membaik ")).toBe("Membaik");
    expect(keadaanKeluarBukti(null, null, "")).toBe("");
  });

  it("pilihan di luar kertas ditambahkan sekali di akhir", () => {
    expect(pilihanKeadaan("Sembuh")).toEqual(["Sembuh", "Dirujuk", "Meninggal", "Paksa Pulang"]);
    expect(pilihanKeadaan("Membaik").at(-1)).toBe("Membaik");
    expect(pilihanKeadaan("")).toHaveLength(4);
  });
});

describe("uraiRencana", () => {
  it("mengenali ragam baris tanggal & awalan jam", () => {
    const teks = "IVFD RL\r\nSelasa, 15/12/2026\r\nJam 10.00 : IVFD RL 20 tpm\nparacetamol 3x1\n\nRabu/16.12.2026\npkl 08:30 Inj. Ondansetron\njam 22,00 : RL\ntgl 17-12-26\nRawat luka";
    expect(uraiRencana(teks)).toEqual([
      { judul: "", baris: [{ jam: "", teks: "IVFD RL" }] },
      { judul: "Selasa, 15/12/2026", baris: [{ jam: "Jam 10.00 :", teks: "IVFD RL 20 tpm" }, { jam: "", teks: "paracetamol 3x1" }] },
      { judul: "Rabu/16.12.2026", baris: [{ jam: "pkl 08:30", teks: "Inj. Ondansetron" }, { jam: "jam 22,00 :", teks: "RL" }] },
      { judul: "tgl 17-12-26", baris: [{ jam: "", teks: "Rawat luka" }] },
    ]);
  });

  it("baris berisi terapi yang memuat tanggal tidak dianggap judul", () => {
    expect(uraiRencana("Kontrol 15/12/2026 di poli")).toEqual([{ judul: "", baris: [{ jam: "", teks: "Kontrol 15/12/2026 di poli" }] }]);
  });

  it("tanpa kehilangan isi: gabungan hasil = teks asal (spasi dirapikan)", () => {
    const teks = [
      "Senin, 1/2/2026", "Jam 1.00 : a", "  jam 10:15 wita ; b   c", "1/2/2026 x", "Jam 10", "pukul 25.99", "minggu", "Jum'at, 4-12-2026 :",
      "***", "3 x 500 mg", "(5/12/2026)", "Jam 08.00-Ceftriaxone", "",
    ].join("\n");
    const kembali = uraiRencana(teks).flatMap((b) => [b.judul, ...b.baris.map((x) => x.jam + x.teks)]).join("");
    expect(kembali.replace(/\s/g, "")).toBe(teks.replace(/\s/g, ""));
  });

  it("teks kosong → tanpa kelompok", () => expect(uraiRencana(" \n\r\n ")).toEqual([]));
});

describe("tindakan", () => {
  const rows = [
    t({ id: "1" }),
    t({ id: "2", nama: "EKG", ruang: "IGD", petugas: "", waktu: "2026-12-14T09:00" }),
    t({ id: "3", nama: "Rawat luka", waktu: "2026-12-15T07:00" }),
  ];
  const ids = (x: TindakanBukti[]) => x.map((r) => r.id);

  it("saringan: semua kata kunci, ruang, dan tanpa petugas", () => {
    const s = { cari: "", ruang: "", tanpaPetugas: false };
    expect(ids(saringTindakan(rows, s, {}))).toEqual(["1", "2", "3"]);
    expect(ids(saringTindakan(rows, { ...s, cari: " LUKA  ns. " }, {}))).toEqual(["3"]);
    expect(ids(saringTindakan(rows, { ...s, cari: "paket" }, { "2": "Luar paket" }))).toEqual(["2"]);
    expect(ids(saringTindakan(rows, { ...s, ruang: "IGD" }, {}))).toEqual(["2"]);
    expect(ids(saringTindakan(rows, { ...s, tanpaPetugas: true }, {}))).toEqual(["2"]);
  });

  it("kelompok per tanggal, urutan tetap", () => {
    expect(perTanggal(rows).map((g) => [g.ymd, ids(g.rows)])).toEqual([["2026-12-14", ["1", "2"]], ["2026-12-15", ["3"]]]);
  });
});

describe("syarat FINAL", () => {
  it("isian lengkap lolos skema & syarat, tanpa rencana terapi pun tidak terhalang", () => {
    const d = lengkap();
    expect(buktiFormSchema.safeParse(d).success).toBe(true);
    for (const kode of ["BP.IGD", "BP.RI"]) expect(definisiForm(kode)!.syaratFinal(d)).toEqual([]);
    for (const l of LANGKAH_BUKTI) expect(statusLangkahBukti(d, l.id, kekuranganBukti(d)[l.id])).toBe("lengkap");
  });

  it("setiap kekurangan punya tujuan fokus", () => {
    const pesan = Object.values(kekuranganBukti(emptyBuktiForm())).flat();
    expect(pesan).toHaveLength(7);
    for (const x of pesan) expect(tujuanBukti(x), x).toMatch(/^bukti-/);
    expect(tujuanBukti("constructor")).toBeNull();
  });

  it("menandai tindakan yang berubah setelah peserta tanda tangan & pasien yang belum keluar", () => {
    const d = lengkap();
    expect(berubahSetelahTtd(d)).toBe(false);
    expect(berubahSetelahTtd({ ...d, tindakan: [...d.tindakan, t({ id: "2" })] })).toBe(true);
    expect(berubahSetelahTtd({ ...d, pesertaTtd: "", tindakan: [] })).toBe(false);
    expect(masihDilayani(d)).toBe(false);
    expect(masihDilayani({ perawatan: [{ ...d.perawatan[0], keluar: "" }] })).toBe(true);
  });

  it("TTD tersimpan tak bisa dipindah antar-slot", () => {
    const lama = { ...lengkap(), pesertaTtd: "ttd:aaa", kepalaTtd: "ttd:bbb" };
    expect(cekTtdBukti(lama, lama)).toBeNull();
    expect(cekTtdBukti(lama, { ...lama, kepalaTtd: "ttd:aaa" })).toBeTruthy();
    expect(cekTtdBukti(lama, { ...lama, kepalaTtd: "" })).toBeNull();
  });

  it("skema menolak id tindakan liar di keterangan", () => {
    expect(buktiFormSchema.safeParse({ ...lengkap(), keterangan: { "a.b": "x" } }).success).toBe(false);
    expect(buktiFormSchema.safeParse({ ...lengkap(), keterangan: { "25121400001": "Paket" } }).success).toBe(true);
  });
});
