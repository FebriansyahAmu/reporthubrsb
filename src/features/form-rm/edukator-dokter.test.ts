import { describe, expect, it } from "vitest";
import { opsiDokter, rapikanDaftarDokter, namaDokterSaya, saranDokter, type DokterEdukator } from "./edukator-dokter";
import { HUBUNGAN_OPTS } from "./edukasi.constants";

const baris = (id: number, nama: string | null, namaPokok: string | null, saya = false) => ({ id, nama, namaPokok, saya });

describe("rapikanDaftarDokter", () => {
  it("urut menurut nama tanpa gelar, buang nama kosong, rapikan spasi", () => {
    const hasil = rapikanDaftarDokter([
      baris(1, "dr. Zainal, Sp.B", "Zainal"),
      baris(2, null, null),
      baris(3, "  Dr. dr.   Ani ", "Ani"),
      baris(4, "drg. Budi", "Budi"),
      baris(5, "   ", ""),
    ]);
    expect(hasil.map((d) => d.nama)).toEqual(["Dr. dr. Ani", "drg. Budi", "dr. Zainal, Sp.B"]);
  });

  it("nama kembar (dua ID dokter, orang sama) digabung; penanda saya dipertahankan", () => {
    const hasil = rapikanDaftarDokter([baris(1, "dr. Ani", "Ani"), baris(2, "DR. ANI", "Ani", true)]);
    expect(hasil).toEqual([{ id: 1, nama: "dr. Ani", saya: true }]);
  });
});

describe("opsiDokter", () => {
  const daftar: DokterEdukator[] = [
    { id: 1, nama: "dr. Ani", saya: false },
    { id: 2, nama: "dr. Budi", saya: true },
    { id: 3, nama: "dr. Citra", saya: false },
  ];

  it("akun login dikelompokkan di atas sebagai 'Akun Anda'", () => {
    expect(opsiDokter(daftar, "")).toEqual([
      { label: "Akun Anda", options: [{ value: "dr. Budi", label: "dr. Budi" }] },
      {
        label: "Dokter",
        options: [
          { value: "dr. Ani", label: "dr. Ani" },
          { value: "dr. Citra", label: "dr. Citra" },
        ],
      },
    ]);
  });

  it("tanpa akun dokter: satu kelompok tanpa judul", () => {
    const g = opsiDokter(daftar.map((d) => ({ ...d, saya: false })), "dr. Ani");
    expect(g).toHaveLength(1);
    expect(g[0].label).toBe("");
    expect(g[0].options.map((o) => o.value)).toEqual(["dr. Ani", "dr. Budi", "dr. Citra"]);
  });

  it("nilai tersimpan di luar daftar tetap tampil (tak hilang diam-diam)", () => {
    const g = opsiDokter(daftar, "dr. Lama (isian lama)");
    expect(g[0]).toEqual({
      label: "Tersimpan di isian",
      options: [{ value: "dr. Lama (isian lama)", label: "dr. Lama (isian lama)", hint: "di luar daftar" }],
    });
    expect(g.map((x) => x.label)).toEqual(["Tersimpan di isian", "Akun Anda", "Dokter"]);
  });

  it("daftar kosong (sedang dimuat) + nilai → nilai tetap bisa ditampilkan", () => {
    const g = opsiDokter([], "dr. Ani");
    expect(g.flatMap((x) => x.options).map((o) => o.value)).toEqual(["dr. Ani"]);
  });

  it("namaDokterSaya", () => {
    expect(namaDokterSaya(daftar)).toBe("dr. Budi");
    expect(namaDokterSaya([])).toBe("");
  });
});

describe("HUBUNGAN_OPTS (RM.03 & RM.21)", () => {
  it("memuat Ayah dan Ibu, tanpa duplikat", () => {
    expect(HUBUNGAN_OPTS).toEqual(expect.arrayContaining(["Ayah", "Ibu"]));
    expect(new Set(HUBUNGAN_OPTS).size).toBe(HUBUNGAN_OPTS.length);
  });
});

describe("saranDokter (RM.04: pilih dari daftar atau ketik bebas)", () => {
  const daftar: DokterEdukator[] = [
    { id: 1, nama: "dr. Ani Lestari, Sp.PD", saya: false },
    { id: 2, nama: "dr. Budi", saya: true },
    { id: 3, nama: "dr. Citra Ani", saya: false },
  ];

  it("tanpa ketikan: semua dokter, akun login di atas", () => {
    expect(saranDokter(daftar, "")).toEqual([
      { label: "Akun Anda", items: ["dr. Budi"] },
      { label: "Dokter", items: ["dr. Ani Lestari, Sp.PD", "dr. Citra Ani"] },
    ]);
  });

  it("semua kata harus cocok, urutan bebas, tanpa peka huruf besar", () => {
    expect(saranDokter(daftar, "LESTARI ani").flatMap((g) => g.items)).toEqual(["dr. Ani Lestari, Sp.PD"]);
  });

  it("nama di luar daftar (perawat) → tanpa saran, tidak dijadikan opsi", () => {
    expect(saranDokter(daftar, "Ns. Dewi")).toEqual([]);
    expect(saranDokter([], "")).toEqual([]);
  });
});
