import { describe, expect, it } from "vitest";
import { kunciBaru } from "./komkep.rapat.isian";
import { skemaCetak, skemaHasil, skemaPeserta, skemaRapatBaru, skemaRapatUbah, skemaTindak } from "./komkep.rapat.schema";

const jadwal = {
  judul: "  Rapat   rutin ",
  jenis: "RUTIN",
  penyelenggara: "KOMITE",
  terbatas: "",
  tanggal: "10/12/2026",
  jamMulai: "9",
  jamSelesai: "11.30",
  tempat: "Aula",
  pimpinan: "",
};
const baru = { ...jadwal, agenda: "1. Buka\n\n- Evaluasi bulan lalu\n", salinDari: "", kali: "1" };
const galat = (h: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) => h.error?.issues.map((i) => i.path.join("."));

describe("skemaRapatBaru", () => {
  it("merapikan isian menjadi nilai kolom", () => {
    expect(skemaRapatBaru.parse(baru)).toMatchObject({
      judul: "Rapat rutin",
      terbatas: false,
      tanggal: "2026-12-10",
      jamMulai: "09:00",
      jamSelesai: "11:30",
      agenda: ["Buka", "Evaluasi bulan lalu"],
      kali: 1,
    });
  });
  it("menunjuk kolom yang salah", () => {
    expect(galat(skemaRapatBaru.safeParse({ ...baru, judul: " ", jenis: "", tanggal: "31/02/2026", jamMulai: "" }))).toEqual(
      expect.arrayContaining(["judul", "jenis", "tanggal", "jamMulai"]),
    );
    expect(galat(skemaRapatBaru.safeParse({ ...baru, jamSelesai: "08.00" }))).toEqual(["jamSelesai"]);
    expect(galat(skemaRapatBaru.safeParse({ ...baru, tanggal: "01/01/1999" }))).toEqual(["tanggal"]);
  });
  it("paling banyak 12 rapat sekali buat", () => {
    expect(skemaRapatBaru.safeParse({ ...baru, kali: "12" }).success).toBe(true);
    for (const kali of ["0", "13", "-1", "1e1", "3.5"]) expect(skemaRapatBaru.safeParse({ ...baru, kali }).success).toBe(false);
  });
});

it("alasan pindah tanggal boleh kosong, tetapi tidak asal-asalan", () => {
  expect(skemaRapatUbah.safeParse({ ...jadwal, versi: 1 }).success).toBe(true);
  expect(galat(skemaRapatUbah.safeParse({ ...jadwal, alasan: "x", versi: 1 }))).toEqual(["alasan"]);
});

it("peserta: tepat satu cara merujuk orang", () => {
  const cek = (p: unknown) => skemaPeserta.safeParse({ peserta: [p], versi: 1 }).success;
  expect([{ id: "p1" }, { tenagaId: "t1" }, { nama: "Tamu", jabatan: "" }].every(cek)).toBe(true);
  expect(cek({ id: "p1", tenagaId: "t1" })).toBe(false);
  expect(cek({ id: "p1", kehadiran: "HADIR" })).toBe(false);
  expect(cek({ nama: "  ", jabatan: "Staf" })).toBe(false);
});

describe("skemaHasil", () => {
  const kunci = kunciBaru();
  const hasil = {
    notulis: "",
    hadir: [{ kunci: "p1", kehadiran: "HADIR" }],
    agenda: [{ kunci, pokok: "Buka", pembahasan: "Baris satu\r\n\r\nBaris dua ", keputusan: "" }],
    tindak: [{ kunci: kunciBaru(), agenda: kunci, uraian: "Kirim surat", pj: "Sekretaris", target: "10/01/2027" }],
    versi: 3,
  };
  it("mempertahankan baris baru di pembahasan", () => {
    expect(skemaHasil.parse(hasil).agenda[0].pembahasan).toBe("Baris satu\n\nBaris dua");
  });
  it("menolak ID buatan sendiri, kehadiran asing, dan teks yang terlalu panjang", () => {
    const tolak = (ubah: object) => skemaHasil.safeParse({ ...hasil, ...ubah }).success;
    expect(tolak({ agenda: [{ ...hasil.agenda[0], kunci: "../x" }] })).toBe(false);
    expect(tolak({ hadir: [{ kunci: "p1", kehadiran: "MUNGKIN" }] })).toBe(false);
    expect(tolak({ agenda: [{ ...hasil.agenda[0], pembahasan: "a".repeat(4001) }] })).toBe(false);
  });
});

it("tindak lanjut boleh dibuka lagi dengan mengosongkan tanggalnya", () => {
  expect(skemaTindak.parse({ selesaiTanggal: "", catatan: "", versi: 1 }).selesaiTanggal).toBeNull();
});

it("hanya dua cetakan yang dikenal", () => {
  expect(skemaCetak.safeParse("notula").success).toBe(true);
  expect(skemaCetak.safeParse(null).success).toBe(false);
  expect(skemaCetak.safeParse("lain").success).toBe(false);
});
