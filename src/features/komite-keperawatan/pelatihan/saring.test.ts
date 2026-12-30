import { describe, expect, it } from "vitest";
import type { StatusPeserta, Untuk } from "@/server/modules/komite-keperawatan/komkep.pelatihan.constants";
import type { PelatihanTampil, PesertaTampil, PetugasPelatihan } from "@/server/modules/komite-keperawatan/komkep.pelatihan.service";
import { pelatihanPerOrang, saringPelatihan, saringPetugas, uraiSaringPelatihan, type SaringPelatihan } from "./saring";

const HD = { id: "u1", nama: "HD", kelompok: "HD" };
const IGD = { id: "u2", nama: "IGD", kelompok: "IGD" };
const KOSONG: SaringPelatihan = { prioritas: "", untuk: "", status: "", profesi: "", kelompok: "", unit: "", tahun: "" };
const saring = (v: Partial<SaringPelatihan> = {}): SaringPelatihan => ({ ...KOSONG, ...v });

const orang = (id: string, nama: string, lain: Partial<PetugasPelatihan> = {}): PetugasPelatihan => ({ id, nama, profesi: "PERAWAT", unit: HD, rangkap: null, bertugas: true, ...lain });
const pelatihan = (id: string, nama: string, prioritas: PelatihanTampil["prioritas"], untuk: Untuk = "KEDUANYA"): PelatihanTampil => ({ id, nama, prioritas, untuk, keterangan: "", versi: 1 });
let nomor = 0;
const ikut = (pelatihanId: string, tenagaId: string, status: StatusPeserta, tahun = 2027): PesertaTampil => ({ id: `x${++nomor}`, pelatihanId, tenagaId, status, tahun, catatan: "", versi: 1 });

const data = {
  tahunIni: 2026,
  petugas: [
    orang("a", "Ani"),
    orang("b", "Budi", { unit: IGD }),
    orang("c", "Citra", { profesi: "BIDAN", unit: null }),
    orang("d", "Dedi", { bertugas: false }),
    orang("e", "Eka", { unit: IGD, rangkap: HD }),
  ],
  pelatihan: [pelatihan("acls", "ACLS", "TINGGI", "PERAWAT"), pelatihan("hd", "Hemodialisis", "TINGGI", "PERAWAT"), pelatihan("nicu", "NICU", "SEDANG"), pelatihan("usg", "USG", null)],
  peserta: [
    ikut("hd", "a", "BELUM"),
    ikut("hd", "b", "SUDAH", 2025),
    ikut("hd", "d", "BELUM"),
    ikut("hd", "e", "TIDAK_BERSEDIA"),
    ikut("nicu", "a", "SUDAH", 2024),
    ikut("nicu", "c", "TIDAK_BERSEDIA"),
  ],
};
const nama = (h: ReturnType<typeof saringPelatihan>) => h.kelompok.flatMap((k) => k.baris.map((b) => b.pelatihan.nama));

describe("saringPelatihan", () => {
  it("mengelompokkan menurut prioritas, kekurangan terbanyak dulu", () => {
    const h = saringPelatihan(data, saring(), "");
    expect(h.kelompok.map((k) => [k.prioritas, k.kurang, k.baris.map((b) => b.pelatihan.nama)])).toEqual([
      ["TINGGI", 1, ["Hemodialisis", "ACLS"]],
      ["SEDANG", 0, ["NICU"]],
      ["KOSONG", 0, ["USG"]],
    ]);
    // Dedi tidak bertugas: tidak ikut angkanya, dan tampil paling belakang.
    expect(h.jumlahStatus).toEqual({ BELUM: 1, DIJADWALKAN: 0, SUDAH: 2, TIDAK_BERSEDIA: 2 });
    expect(h.kelompok[0].baris[0].tampil.map((p) => p.orang.nama)).toEqual(["Ani", "Budi", "Eka", "Dedi"]);
    expect(h.kelompok[0].baris[0].tercatat).toBe(4);
  });

  it("jumlah tiap prioritas tidak ikut berubah saat salah satunya dipilih", () => {
    const h = saringPelatihan(data, saring({ prioritas: "SEDANG" }), "");
    expect(nama(h)).toEqual(["NICU"]);
    expect(h.jumlahPrioritas).toEqual({ SEMUA: 4, TINGGI: 2, SEDANG: 1, RENDAH: 0, KOSONG: 1 });
    expect(h.jumlahStatus.SUDAH).toBe(1);
  });

  it("status menyembunyikan pelatihan tanpa peserta itu, tetapi tidak mengubah angka status dan kemajuannya", () => {
    const h = saringPelatihan(data, saring({ status: "BELUM" }), "");
    expect(nama(h)).toEqual(["Hemodialisis"]);
    expect(h.jumlahStatus).toEqual({ BELUM: 1, DIJADWALKAN: 0, SUDAH: 2, TIDAK_BERSEDIA: 2 });
    expect(h.kelompok[0].baris[0].hitungan).toMatchObject({ SUDAH: 1, sasaran: 2 });
    // Angka di tombol = baris yang tampil, jadi yang tidak bertugas tidak ikut.
    expect(h.kelompok[0].baris[0].tampil.map((p) => p.orang.nama)).toEqual(["Ani"]);
  });

  it("yang baru saja diubah tetap tampil walau di luar saringan", () => {
    const budi = data.peserta[1];
    expect(saringPelatihan(data, saring({ status: "BELUM" }), "", new Set([budi.id])).kelompok[0].baris[0].tampil.map((p) => p.orang.nama)).toEqual(["Ani", "Budi"]);
  });

  it("unit (termasuk yang merangkap) dan tahun mempersempit kemajuannya", () => {
    const hd = saringPelatihan(data, saring({ unit: "HD" }), "");
    expect(nama(hd)).toEqual(["Hemodialisis", "NICU"]);
    expect(hd.kelompok[0].baris[0].tampil.map((p) => p.orang.nama)).toEqual(["Ani", "Eka", "Dedi"]);
    expect(saringPelatihan(data, saring({ tahun: "2025" }), "").kelompok[0].baris[0].hitungan.sasaran).toBe(1);
    expect(nama(saringPelatihan(data, saring({ unit: "belum" }), ""))).toEqual(["NICU"]);
  });

  it("mencari nama pelatihan atau nama orang", () => {
    expect(saringPelatihan(data, saring(), "hemo").kelompok[0].baris[0].tampil).toHaveLength(4);
    const ani = saringPelatihan(data, saring(), "ani");
    expect(nama(ani)).toEqual(["Hemodialisis", "NICU"]);
    expect(ani.kelompok[0].baris[0].tampil.map((p) => p.orang.nama)).toEqual(["Ani"]);
    // Kemajuannya tetap milik pelatihannya, bukan milik hasil pencarian.
    expect(ani.kelompok[0].baris[0].hitungan.sasaran).toBe(2);
  });

  it("hanya untuk perawat", () => {
    expect(nama(saringPelatihan(data, saring({ untuk: "PERAWAT" }), ""))).toEqual(["Hemodialisis", "ACLS"]);
  });
});

describe("saringPetugas", () => {
  it("jumlah ketiga kelompok = semua yang bertugas", () => {
    const h = saringPetugas(data, saring(), "");
    expect(h.jumlah).toEqual({ SEMUA: 4, KURANG: 1, SUDAH: 1, TANPA: 2 });
    expect(h.baris.map((b) => b.orang.nama)).toEqual(["Ani", "Budi", "Citra", "Eka"]);
  });
  it("kelompok, profesi, dan prioritas", () => {
    expect(saringPetugas(data, saring({ kelompok: "TANPA" }), "").baris.map((b) => b.orang.nama)).toEqual(["Citra", "Eka"]);
    expect(saringPetugas(data, saring({ profesi: "BIDAN" }), "").jumlah.SEMUA).toBe(1);
    // Hanya NICU yang dilihat: Ani sudah, Citra tidak bersedia.
    expect(saringPetugas(data, saring({ prioritas: "SEDANG" }), "").jumlah).toEqual({ SEMUA: 2, KURANG: 0, SUDAH: 1, TANPA: 1 });
  });
  it("nama pelatihan juga bisa dicari", () => {
    expect(saringPetugas(data, saring(), "nicu").baris.map((b) => b.orang.nama)).toEqual(["Ani", "Citra"]);
  });
  it("yang belum dilatih di depan", () => {
    expect(pelatihanPerOrang(data).get("a")!.map((x) => x.pelatihan.nama)).toEqual(["Hemodialisis", "NICU"]);
  });
});

describe("uraiSaringPelatihan", () => {
  it("mengabaikan nilai yang tidak dikenal", () => {
    const s = uraiSaringPelatihan(new URLSearchParams("prioritas=KOSONG&status=LULUS&unit=x&tahun=2027&kelompok=TANPA"), new Set(["u1"]), [2027]);
    expect(s).toEqual({ ...KOSONG, prioritas: "KOSONG", tahun: "2027", kelompok: "TANPA" });
  });
});
