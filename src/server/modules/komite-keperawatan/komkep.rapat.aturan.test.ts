import { describe, expect, it } from "vitest";
import {
  bisaDitetapkan,
  jarakTarget,
  judulBerulang,
  kaliSampaiDesember,
  keadaanRapat,
  keadaanTindak,
  kiniWita,
  kuorumTercapai,
  rapatEtik,
  rentangJam,
  sudahLewat,
  syaratNotula,
  tanggalBerulang,
  uraiJam,
  urutTindak,
} from "./komkep.rapat.aturan";

const RAPAT = { tanggal: "2027-08-19", jamMulai: "09:00", jamSelesai: "11:00", ditetapkan: false, dibatalkan: false };

describe("kiniWita", () => {
  it("memakai WITA walau server di zona lain", () => {
    expect(kiniWita(new Date("2026-12-31T16:05:00Z"))).toEqual({ tanggal: "2027-01-01", jam: "00:05" });
    expect(kiniWita(new Date("2027-08-19T03:00:00Z"))).toEqual({ tanggal: "2027-08-19", jam: "11:00" });
  });
});

describe("keadaanRapat", () => {
  const pada = (tanggal: string, jam: string, r = RAPAT) => keadaanRapat(r, { tanggal, jam });
  it("perlu hasil begitu jam selesainya lewat", () => {
    expect(pada("2027-08-18", "23:59")).toBe("TERJADWAL");
    expect(pada("2027-08-19", "10:30")).toBe("TERJADWAL");
    expect(pada("2027-08-19", "11:00")).toBe("TERJADWAL");
    expect(pada("2027-08-19", "11:01")).toBe("PERLU_HASIL");
    expect(pada("2027-08-20", "00:00")).toBe("PERLU_HASIL");
  });
  it("tanpa jam selesai dihitung dari jam mulai", () => {
    expect(sudahLewat({ ...RAPAT, jamSelesai: "" }, { tanggal: "2027-08-19", jam: "09:01" })).toBe(true);
    expect(sudahLewat({ ...RAPAT, jamSelesai: "" }, { tanggal: "2027-08-19", jam: "08:59" })).toBe(false);
  });
  it("batal menang atas selesai, selesai menang atas waktu", () => {
    expect(pada("2027-08-19", "08:00", { ...RAPAT, ditetapkan: true })).toBe("SELESAI");
    expect(pada("2027-08-20", "08:00", { ...RAPAT, ditetapkan: true, dibatalkan: true })).toBe("DIBATALKAN");
  });
});

describe("tindak lanjut", () => {
  const t = (target: string, selesaiTanggal: string | null = null) => ({ target, selesaiTanggal });
  it("terlambat baru sehari setelah target", () => {
    expect(keadaanTindak(t("2027-09-19"), "2027-09-19")).toBe("BERJALAN");
    expect(keadaanTindak(t("2027-09-19"), "2027-09-20")).toBe("TERLAMBAT");
    expect(keadaanTindak(t("2027-09-19", "2027-10-01"), "2027-12-01")).toBe("SELESAI");
  });
  it("yang belum selesai di depan menurut target", () => {
    const urut = urutTindak([t("2027-01-01", "2027-01-02"), t("2027-05-01"), t("2027-03-01"), t("2027-01-01", "2027-02-02")]);
    expect(urut).toEqual([t("2027-03-01"), t("2027-05-01"), t("2027-01-01", "2027-02-02"), t("2027-01-01", "2027-01-02")]);
  });
  it("menyebut jarak ke target", () => {
    expect(jarakTarget("2027-01-05", "2027-01-08")).toBe("Lewat 3 hari");
    expect(jarakTarget("2027-01-08", "2027-01-08")).toBe("Hari ini");
    expect(jarakTarget("2027-01-13", "2027-01-08")).toBe("5 hari lagi");
    expect(jarakTarget("2027-05-13", "2027-01-08")).toBe("");
  });
});

describe("kuorumTercapai", () => {
  it("lebih dari separuh, bukan tepat separuh", () => {
    expect(kuorumTercapai(7, 14)).toBe(false);
    expect(kuorumTercapai(8, 14)).toBe(true);
    expect(kuorumTercapai(0, 0)).toBe(false);
  });
});

describe("syaratNotula", () => {
  const lengkap = { notulis: "Notulis Uji", peserta: [{ kehadiran: "HADIR" }, { kehadiran: "TIDAK" }], agenda: [{ pembahasan: "Dibahas" }] };
  it("beres bila notulis, kehadiran, dan pembahasan terisi", () => {
    expect(syaratNotula(lengkap).every((s) => s.beres)).toBe(true);
    expect(bisaDitetapkan(lengkap, false)).toBe(true);
  });
  it("menyebut yang masih kurang", () => {
    const kurang = syaratNotula({ notulis: "", peserta: [{ kehadiran: "" }, { kehadiran: "HADIR" }], agenda: [{ pembahasan: " \n" }, { pembahasan: "Ada" }] });
    expect(kurang.map((s) => s.beres)).toEqual([false, false, false]);
    expect(kurang[1].label).toContain("1 peserta");
    expect(kurang[2].label).toContain("1 butir");
  });
  it("tanpa peserta atau agenda belum bisa ditetapkan, kecuali ada pindaian", () => {
    const kosong = { notulis: "", peserta: [], agenda: [] };
    expect(bisaDitetapkan({ ...lengkap, peserta: [] }, false)).toBe(false);
    expect(bisaDitetapkan({ ...lengkap, agenda: [] }, false)).toBe(false);
    expect(bisaDitetapkan(kosong, true)).toBe(true);
  });
});

describe("jadwal berulang", () => {
  it("31 Januari jatuh di hari terakhir bulan yang lebih pendek dan kembali ke 31", () => {
    expect(tanggalBerulang("2027-01-31", 5)).toEqual(["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30", "2027-05-31"]);
  });
  it("paling banyak 12, paling sedikit 1", () => {
    expect(tanggalBerulang("2027-01-10", 40)).toHaveLength(12);
    expect(tanggalBerulang("2027-01-10", 0)).toEqual(["2027-01-10"]);
  });
  it("sampai Desember tahun yang sama", () => {
    expect(kaliSampaiDesember("2027-01-10")).toBe(12);
    expect(kaliSampaiDesember("2027-12-10")).toBe(1);
    expect(tanggalBerulang("2027-08-10", kaliSampaiDesember("2027-08-10")).at(-1)).toBe("2027-12-10");
  });
  it("menyebut bulannya di judul", () => {
    expect(judulBerulang("Rapat rutin", "2027-03-10")).toBe("Rapat rutin Maret");
    expect(judulBerulang("Rapat rutin Januari", "2027-03-10")).toBe("Rapat rutin Maret");
    expect(judulBerulang("Rapat rutin Januari 2027 komite", "2027-03-10")).toBe("Rapat rutin Maret 2027 komite");
    // "Mei" di dalam kata lain bukan nama bulan.
    expect(judulBerulang("Rapat Meiosis", "2027-03-10")).toBe("Rapat Meiosis Maret");
  });
});

describe("jam", () => {
  it("menerima cara menulis yang lazim", () => {
    for (const t of ["9", "09", "9.00", "09:00", "0900", "900", " 09.00 WITA "]) expect(uraiJam(t), t).toBe("09:00");
    expect(uraiJam("13.45")).toBe("13:45");
    for (const t of ["", "24.00", "9.60", "9.5", "pagi", "12345"]) expect(uraiJam(t), t).toBeNull();
  });
  it("menulis rentangnya", () => {
    expect(rentangJam(RAPAT)).toBe("09.00–11.00");
    expect(rentangJam({ jamMulai: "09:00", jamSelesai: "" })).toBe("09.00");
  });
});

describe("rapatEtik", () => {
  it("terbatas, atau milik Subkomite Etik dan Disiplin", () => {
    expect(rapatEtik({ penyelenggara: "MUTU", terbatas: true })).toBe(true);
    expect(rapatEtik({ penyelenggara: "ETIK", terbatas: false })).toBe(true);
    expect(rapatEtik({ penyelenggara: "KOMITE", terbatas: false })).toBe(false);
  });
});
