import { describe, expect, it } from "vitest";
import { skemaPelaksanaan } from "./komkep.proker.schema";

const ISI = { catatan: "SELESAI", mulai: "10/08/2027", selesai: "", hasil: "Diikuti 18 perawat", hambatan: "", versi: 1 };
const galat = (d: unknown) => {
  const r = skemaPelaksanaan.safeParse(d);
  return r.success ? [] : r.error.issues.map((i) => i.path.join("."));
};

describe("skemaPelaksanaan", () => {
  it("menerima catatan yang lengkap", () => {
    expect(skemaPelaksanaan.parse(ISI)).toMatchObject({ mulai: "2027-08-10", selesai: null, hasil: "Diikuti 18 perawat" });
  });

  it("mewajibkan tanggal hanya bila sudah dilaksanakan", () => {
    expect(galat({ ...ISI, mulai: "" })).toEqual(["mulai"]);
    expect(galat({ ...ISI, mulai: "31/02/2027" })).toContain("mulai");
    expect(galat({ ...ISI, selesai: "09/08/2027" })).toEqual(["selesai"]);
  });

  it("mengabaikan sisa isian kolom yang tidak tampil", () => {
    const sisa = { ...ISI, mulai: "31/02/2027", selesai: "xx", hasil: "h".repeat(900) };
    expect(skemaPelaksanaan.parse({ ...sisa, catatan: "TIDAK", hambatan: "Penguji berhalangan" })).toMatchObject({
      mulai: null,
      selesai: null,
      hasil: "",
      hambatan: "Penguji berhalangan",
    });
    expect(skemaPelaksanaan.parse({ ...sisa, catatan: "NIHIL", hambatan: "x".repeat(900) })).toMatchObject({ mulai: null, hasil: "", hambatan: "" });
  });

  it("menyimpan hambatan jadwal yang belum dilaksanakan", () => {
    expect(skemaPelaksanaan.parse({ ...ISI, catatan: "BELUM", hambatan: "Mundur ke 24 September" })).toMatchObject({
      catatan: "BELUM",
      mulai: null,
      hambatan: "Mundur ke 24 September",
    });
  });

  it("mewajibkan alasan bila tidak dilaksanakan", () => {
    expect(galat({ ...ISI, catatan: "TIDAK" })).toEqual(["hambatan"]);
  });

  it("menolak isian yang bukan objek atau keadaan yang tidak dikenal", () => {
    expect(skemaPelaksanaan.safeParse(null).success).toBe(false);
    expect(galat({ ...ISI, catatan: "LAIN" })).toContain("catatan");
  });
});
