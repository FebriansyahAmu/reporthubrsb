import { describe, expect, it } from "vitest";
import { BELUM_DITEMPATKAN, hitungStatus, periksaData, ringkas, tambahBulan, type DataKredensial, type IzinRingkas } from "./komkep.aturan";
import { uraiNip } from "./komkep.nip";

const HARI_INI = "2026-12-17";
const NIP = "199001012015012999";
const sip = (sampai: string | null, terbit: string | null = null): IzinRingkas => ({ jenis: "SIP", nomor: `SIP/${sampai}`, terbit, sampai });
const STR: IzinRingkas = { jenis: "STR", nomor: "STR-1", terbit: null, sampai: null };
const IGD = { kelompok: "IGD", pelayanan: true };
const KANTOR = { kelompok: "Manajemen", pelayanan: false };

const orang = (u: Partial<DataKredensial> = {}): DataKredensial => ({
  nip: NIP,
  profesi: "PERAWAT",
  pendidikan: "D3",
  gelarBelakang: "A.Md.Kep",
  statusKerja: "AKTIF",
  unit: IGD,
  unitRangkap: null,
  izin: [STR],
  hentiSip: [],
  prosesBerjalan: false,
  ...u,
});
const status = (u: Partial<DataKredensial>, ambang = 6) => hitungStatus(orang(u), HARI_INI, ambang);

describe("SIP dihentikan oleh tindakan disiplin", () => {
  const str = (mulai: string, sampai: string | null) => ({ sebab: "STR" as const, mulai, sampai });
  const cabut = (mulai: string) => ({ sebab: "SIP" as const, mulai, sampai: null });
  const lama = sip("2029-01-01", "2024-01-01");

  it("STR dinonaktifkan: hanya selama masanya, hari pertama dan terakhir termasuk", () => {
    const h = (mulai: string, sampai: string | null) => status({ izin: [lama], hentiSip: [str(mulai, sampai)] });
    expect(h("2026-12-17", "2026-12-17")).toMatchObject({ status: "TIDAK_BERLAKU", sipBerlaku: false, dihentikan: true, melayaniTanpaSip: true });
    expect(h("2026-12-18", "2027-06-17")).toMatchObject({ status: "AKTIF", dihentikan: false });
    expect(h("2026-06-17", "2026-12-16")).toMatchObject({ status: "AKTIF", sipBerlaku: true, melayaniTanpaSip: false });
  });

  it("SIP dicabut: pulih bila SIP yang terbit sesudahnya dicatat", () => {
    const h = (izin: IzinRingkas[]) => status({ izin, hentiSip: [cabut("2026-11-01")] });
    expect(h([lama])).toMatchObject({ status: "TIDAK_BERLAKU", sip: lama });
    const baru = sip("2028-12-01", "2026-12-01");
    // Yang dicabut lebih panjang masanya, tetapi yang dipakai yang baru.
    expect(h([lama, baru])).toMatchObject({ status: "AKTIF", sip: baru, sipBerlaku: true });
    // Terbit pada hari pencabutan, atau tanpa tanggal terbit: belum terbukti terbit sesudahnya.
    expect(h([lama, sip("2031-11-01", "2026-11-01")]).status).toBe("TIDAK_BERLAKU");
    expect(h([lama, sip("2031-12-01")]).status).toBe("TIDAK_BERLAKU");
  });

  it("masa SIP diperiksa pada SIP yang dipakai, bukan yang sudah dicabut", () => {
    const kepanjangan = sip("2034-01-01", "2024-01-01");
    const temuan = (izin: IzinRingkas[]) => periksaData(orang({ izin: [STR, ...izin], hentiSip: [cabut("2026-11-01")] }), HARI_INI);
    expect(temuan([kepanjangan])).toEqual(["MASA_SIP"]);
    expect(temuan([kepanjangan, sip("2031-11-30", "2026-12-01")])).toEqual([]);
  });

  it("STR yang dinonaktifkan menghentikan SIP baru juga", () => {
    const baru = sip("2031-12-01", "2026-12-01");
    expect(status({ izin: [lama, baru], hentiSip: [cabut("2026-11-01"), str("2026-12-10", "2027-06-09")] })).toMatchObject({ status: "TIDAK_BERLAKU", sip: baru });
  });

  it("pencabutan yang belum tiba tidak berpengaruh; SIP yang memang sudah habis tetap kedaluwarsa", () => {
    expect(status({ izin: [lama], hentiSip: [cabut("2027-01-01")] }).status).toBe("AKTIF");
    expect(status({ izin: [sip("2026-01-01", "2021-01-01")], hentiSip: [cabut("2025-06-01")] })).toMatchObject({ status: "KEDALUWARSA", dihentikan: false });
    expect(status({ izin: [], hentiSip: [cabut("2025-06-01"), str("2026-01-01", null)] })).toMatchObject({ status: "BELUM_ADA", dihentikan: false, sip: null });
  });

  it("menang atas pengurusan yang berjalan, kalah dari tidak bertugas", () => {
    expect(status({ izin: [lama], hentiSip: [cabut("2026-11-01")], prosesBerjalan: true })).toMatchObject({ status: "TIDAK_BERLAKU", sedangDiurus: true });
    expect(status({ izin: [lama], hentiSip: [cabut("2026-11-01")], statusKerja: "BERHENTI" })).toMatchObject({ status: "TIDAK_BERTUGAS", dihentikan: true, melayaniTanpaSip: false });
  });
});

describe("status kredensialing: batas tanggal", () => {
  it("berakhir kemarin → kedaluwarsa; hari ini & besok → masih berlaku", () => {
    expect(status({ izin: [sip("2026-12-16")] })).toMatchObject({ status: "KEDALUWARSA", sipBerlaku: false, sisaHari: -1 });
    expect(status({ izin: [sip("2026-12-17")] })).toMatchObject({ status: "SEGERA", sipBerlaku: true, sisaHari: 0 });
    expect(status({ izin: [sip("2026-12-18")] })).toMatchObject({ status: "SEGERA", sisaHari: 1 });
  });

  it("tepat di ambang → segera berakhir; sehari setelahnya → aktif", () => {
    expect(status({ izin: [sip("2027-06-17")] }).status).toBe("SEGERA");
    expect(status({ izin: [sip("2027-06-18")] }).status).toBe("AKTIF");
    expect(status({ izin: [sip("2027-04-17")] }, 4).status).toBe("SEGERA");
    expect(status({ izin: [sip("2027-04-18")] }, 4).status).toBe("AKTIF");
  });

  it("geser bulan dijepit ke akhir bulan", () => {
    expect(tambahBulan("2026-08-31", 6)).toBe("2027-02-28");
    expect(tambahBulan("2027-08-31", 6)).toBe("2028-02-29");
    expect(tambahBulan("2026-12-17", 6)).toBe("2027-06-17");
    expect(tambahBulan("2028-02-29", 60)).toBe("2033-02-28");
  });
});

describe("status kredensialing: urutan aturan", () => {
  it("tanpa SIP: diurus → pengurusan, tidak diurus → belum ada", () => {
    expect(status({ izin: [], prosesBerjalan: true }).status).toBe("PENGURUSAN");
    expect(status({ izin: [] })).toMatchObject({ status: "BELUM_ADA", sip: null, sisaHari: null });
  });

  it("SIP habis tetapi diurus → pengurusan; SIP berlaku tetap aktif walau diurus", () => {
    expect(status({ izin: [sip("2026-10-16")], prosesBerjalan: true }).status).toBe("PENGURUSAN");
    expect(status({ izin: [sip("2030-01-01")], prosesBerjalan: true })).toMatchObject({ status: "AKTIF", sedangDiurus: true });
  });

  it("tidak bertugas mengalahkan semuanya", () => {
    expect(status({ statusKerja: "TUGAS_BELAJAR", izin: [sip("2030-01-01")] })).toMatchObject({ status: "TIDAK_BERTUGAS", melayaniTanpaSip: false });
  });

  it("beberapa SIP: yang paling akhir berlakunya; STR & SIP tanpa tanggal akhir tidak dihitung", () => {
    expect(status({ izin: [sip("2025-01-01"), sip("2031-01-01"), sip("2028-01-01")] })).toMatchObject({ status: "AKTIF", sip: { sampai: "2031-01-01" } });
    expect(status({ izin: [STR, sip(null)] }).status).toBe("BELUM_ADA");
  });

  it("melayani tanpa SIP berlaku: termasuk yang sedang diurus & yang merangkap di unit pelayanan", () => {
    expect(status({ izin: [], prosesBerjalan: true }).melayaniTanpaSip).toBe(true);
    expect(status({ izin: [], unit: KANTOR }).melayaniTanpaSip).toBe(false);
    expect(status({ izin: [], unit: KANTOR, unitRangkap: { pelayanan: true } }).melayaniTanpaSip).toBe(true);
    expect(status({ izin: [], unit: null }).melayaniTanpaSip).toBe(false);
    expect(status({ izin: [sip(HARI_INI)] }).melayaniTanpaSip).toBe(false);
  });
});

describe("temuan data", () => {
  it("data lengkap → tidak ada temuan", () => {
    expect(periksaData(orang({ izin: [STR, sip("2031-01-05", "2026-01-05")] }), HARI_INI)).toEqual([]);
  });

  it("NIP, STR, masa SIP, gelar, dan unit", () => {
    expect(periksaData(orang({ nip: null }), HARI_INI)).toEqual(["NIP"]);
    expect(periksaData(orang({ nip: "19900101201501299" }), HARI_INI)).toEqual(["NIP"]);
    expect(periksaData(orang({ izin: [] }), HARI_INI)).toEqual(["STR"]);
    expect(periksaData(orang({ izin: [STR, sip("2031-01-06", "2026-01-05")] }), HARI_INI)).toEqual(["MASA_SIP"]);
    expect(periksaData(orang({ gelarBelakang: "S.Keb" }), HARI_INI)).toEqual(["PENDIDIKAN"]);
    expect(periksaData(orang({ gelarBelakang: "S.Kep", pendidikan: "S1" }), HARI_INI)).toEqual([]);
    expect(periksaData(orang({ unit: null }), HARI_INI)).toEqual(["UNIT"]);
    expect(periksaData(orang({ unit: null, statusKerja: "TUGAS_BELAJAR" }), HARI_INI)).toEqual([]);
  });
});

describe("NIP", () => {
  it("PNS memakai bulan, PPPK memakai kode 21", () => {
    expect(uraiNip("199001012015012999")).toEqual({ pppk: false, tanggalLahir: "1990-01-01", jenisKelamin: "P" });
    expect(uraiNip("199002282023211999")).toEqual({ pppk: true, tanggalLahir: "1990-02-28", jenisKelamin: "L" });
  });

  it.each([null, "", "19900101201501299", "1990010120150129990", "199013012015012999", "199002302015012999", "199001012015302999", "199001012015013999", "199001011995012999", "19900101201501299X"])(
    "%s → tidak bisa dipegang",
    (nip) => expect(uraiNip(nip)).toBeNull(),
  );
});

describe("rekap", () => {
  it("jumlah status = jumlah orang; kelompok hanya yang bertugas; unit pelayanan terendah di atas", () => {
    const r = ringkas(
      [
        orang({ izin: [sip("2030-01-01")] }),
        orang({ izin: [sip("2027-01-02")] }),
        orang({ izin: [], prosesBerjalan: true, unit: { kelompok: "Nifas", pelayanan: true }, profesi: "BIDAN" }),
        orang({ izin: [], unit: KANTOR }),
        orang({ izin: [], unit: null }),
        orang({ izin: [], unit: null, statusKerja: "TUGAS_BELAJAR" }),
      ],
      HARI_INI,
      6,
    );
    expect(r.status).toEqual({ AKTIF: 1, SEGERA: 1, PENGURUSAN: 1, KEDALUWARSA: 0, BELUM_ADA: 2, TIDAK_BERLAKU: 0, TIDAK_BERTUGAS: 1 });
    expect(r).toMatchObject({ total: 6, perawat: 5, bidan: 1, bertugas: 5, sipBerlaku: 2, melayaniTanpaSip: 1, sedangDiurus: 1, berakhirTerdekat: "2027-01-02" });
    expect(r.kelompok.map((k) => [k.nama, k.sipBerlaku, k.bertugas])).toEqual([
      ["Nifas", 0, 1],
      ["IGD", 2, 2],
      ["Manajemen", 0, 1],
      [BELUM_DITEMPATKAN, 0, 1],
    ]);
    expect(Object.values(r.status).reduce((a, b) => a + b)).toBe(r.total);
  });

  it("SIP yang dihentikan dihitung melayani tanpa SIP, dan jumlah semua status tetap sama dengan totalnya", () => {
    const r = ringkas([orang({ izin: [sip("2030-01-01")] }), orang({ izin: [sip("2030-01-01")], hentiSip: [{ sebab: "STR", mulai: "2026-12-01", sampai: "2027-05-31" }] })], HARI_INI, 6);
    expect(r.status).toMatchObject({ AKTIF: 1, TIDAK_BERLAKU: 1 });
    expect(r).toMatchObject({ bertugas: 2, sipBerlaku: 1, melayaniTanpaSip: 1 });
    expect(Object.values(r.status).reduce((a, b) => a + b)).toBe(r.total);
  });

  it("tanpa data → semua nol", () => {
    expect(ringkas([], HARI_INI, 6)).toMatchObject({ total: 0, sipBerlaku: 0, kelompok: [], berakhirTerdekat: null });
  });
});
