import { describe, expect, it } from "vitest";
import {
  bandingkanPelatihan,
  gantiStatus,
  hitungPeserta,
  namaMirip,
  namaSama,
  perluDiperbarui,
  pilihanTahun,
  selesaiSemua,
  sesuaiProfesi,
  urutanPrioritas,
  type DataPeserta,
} from "./komkep.pelatihan.aturan";
import type { StatusPeserta } from "./komkep.pelatihan.constants";
import { isianPeserta, kelompokkanPerubahan } from "./komkep.pelatihan.isian";
import { skemaPelatihanBaru, skemaPelatihanUbah, skemaPesertaBaru, skemaPesertaHapus, skemaPesertaUbah } from "./komkep.pelatihan.schema";
import { kalimatKegiatan } from "./komkep.proker.isian";

const orang = (status: StatusPeserta, n = 1, lain: Partial<DataPeserta> = {}): DataPeserta[] =>
  Array.from({ length: n }, () => ({ status, tahun: 2027, bertugas: true, ...lain }));

describe("hitungPeserta", () => {
  it("menghitung kekurangan, kemajuan, dan yang tidak bersedia", () => {
    const h = hitungPeserta([...orang("SUDAH", 6), ...orang("BELUM", 2), ...orang("DIJADWALKAN")], 2026);
    expect(h).toMatchObject({ SUDAH: 6, BELUM: 2, DIJADWALKAN: 1, kurang: 3, sasaran: 9 });
    // PONEK 6 dari 9 menjadi 6 dari 8 bila satu orang tidak bersedia.
    expect(hitungPeserta([...orang("SUDAH", 6), ...orang("BELUM", 2), ...orang("TIDAK_BERSEDIA")], 2026)).toMatchObject({ sasaran: 8, kurang: 2, TIDAK_BERSEDIA: 1 });
  });

  it("tidak menghitung yang tidak sedang bertugas", () => {
    expect(hitungPeserta([...orang("BELUM", 2, { bertugas: false }), ...orang("SUDAH", 1, { bertugas: false }), ...orang("SUDAH")], 2026)).toMatchObject({ kurang: 0, sasaran: 1, SUDAH: 1 });
  });

  it("menandai jadwal yang tahunnya sudah lewat", () => {
    const btcls = orang("DIJADWALKAN", 27, { tahun: 2026 });
    expect(hitungPeserta(btcls, 2026).lewatJadwal).toBe(0);
    expect(hitungPeserta(btcls, 2027).lewatJadwal).toBe(27);
    expect(perluDiperbarui({ status: "BELUM", tahun: 2025 }, 2027)).toBe(false);
  });

  it("yang ditandai Sudah tidak dibiarkan bertahun depan", () => {
    expect(gantiStatus(2027, "SUDAH", 2026)).toEqual({ status: "SUDAH", tahun: 2026 });
    expect(gantiStatus(2025, "SUDAH", 2026)).toEqual({ status: "SUDAH" });
    expect(gantiStatus(2027, "DIJADWALKAN", 2026)).toEqual({ status: "DIJADWALKAN" });
  });

  it("selesai semua: ada sasarannya dan tidak ada yang kurang", () => {
    expect(selesaiSemua(hitungPeserta(orang("SUDAH", 3), 2026))).toBe(true);
    expect(selesaiSemua(hitungPeserta([], 2026))).toBe(false);
    expect(selesaiSemua(hitungPeserta(orang("TIDAK_BERSEDIA", 2), 2026))).toBe(false);
  });
});

describe("urutan", () => {
  it("prioritas tinggi dulu, belum dinilai terakhir", () => {
    expect(([null, "RENDAH", "TINGGI", "SEDANG"] as const).toSorted((a, b) => urutanPrioritas(a) - urutanPrioritas(b))).toEqual(["TINGGI", "SEDANG", "RENDAH", null]);
  });

  it("kekurangan terbanyak dulu, yang kosong di tengah, yang selesai semua di bawah", () => {
    const p = (nama: string, isi: DataPeserta[]) => ({ nama, hitungan: hitungPeserta(isi, 2026) });
    const daftar = [p("Mata dasar", orang("SUDAH", 3)), p("Radiologi", []), p("ACLS", []), p("IPCN", orang("BELUM", 2)), p("Hemodialisis", orang("BELUM", 7))];
    expect(daftar.sort(bandingkanPelatihan).map((x) => x.nama)).toEqual(["Hemodialisis", "IPCN", "ACLS", "Radiologi", "Mata dasar"]);
  });

  it("tahun: dua tahun ke depan sampai sepuluh tahun ke belakang", () => {
    const t = pilihanTahun(2026);
    expect([t[0], t.at(-1), t.length]).toEqual([2028, 2016, 13]);
  });
});

describe("nama pelatihan", () => {
  const ada = ["Hemodialisis", "ICU/ICCU", "NICU", "Manajemen kepala ruangan", "Mata dasar"];
  it("mengenali yang mirip walau ejaannya lain", () => {
    expect(namaMirip("Hemodialisa", ada)).toEqual(["Hemodialisis"]);
    expect(namaMirip("Dialisis bagi perawat", ada)).toEqual(["Hemodialisis"]);
    expect(namaMirip("pelatihan icu", ada)).toEqual(["ICU/ICCU", "NICU"]);
  });
  it("tidak terkecoh kata yang umum atau terlalu pendek", () => {
    expect(namaMirip("Pelatihan dasar", ada)).toEqual([]);
    expect(namaMirip("ic", ada)).toEqual([]);
  });
  it("sama bila hanya beda huruf besar atau spasi", () => {
    expect(namaSama(" mata  DASAR", "Mata dasar")).toBe(true);
    expect(namaSama("Mata", "Mata dasar")).toBe(false);
  });
  it("profesi yang boleh ikut", () => {
    expect([sesuaiProfesi("KEDUANYA", "BIDAN"), sesuaiProfesi("PERAWAT", "BIDAN"), sesuaiProfesi("BIDAN", "BIDAN")]).toEqual([true, false, true]);
  });
});

describe("skema", () => {
  const baru = { nama: "  Mata   dasar ", untuk: "PERAWAT", prioritas: "TINGGI", keterangan: "" };
  const kolom = (h: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) => h.error?.issues.map((i) => String(i.path[0]));

  it("pelatihan baru wajib bernama dan dinilai", () => {
    expect(skemaPelatihanBaru.parse(baru).nama).toBe("Mata dasar");
    expect(kolom(skemaPelatihanBaru.safeParse({ ...baru, nama: " - ", untuk: "", prioritas: "" }))).toEqual(["nama", "untuk", "prioritas"]);
    expect(kolom(skemaPelatihanBaru.safeParse({ ...baru, nama: "x".repeat(201), keterangan: "x".repeat(501) }))).toEqual(["nama", "keterangan"]);
  });
  it("yang belum dinilai tetap bisa diubah", () => {
    expect(skemaPelatihanUbah.parse({ ...baru, prioritas: "", versi: 1 }).prioritas).toBeNull();
    expect(kolom(skemaPelatihanUbah.safeParse({ ...baru, prioritas: "MERAH", versi: 1 }))).toEqual(["prioritas"]);
  });
  it("peserta: ID sah, tidak ganda, dan jumlahnya terbatas", () => {
    expect(skemaPesertaBaru.parse({ tenaga: ["a1", "b2"], tahun: 2027 }).tenaga).toHaveLength(2);
    for (const tenaga of [[], ["a1", "a1"], ["a'1"], Array.from({ length: 201 }, (_, i) => `a${i}`)]) {
      expect(kolom(skemaPesertaBaru.safeParse({ tenaga, tahun: 2027 }))).toEqual(["tenaga"]);
    }
    expect(kolom(skemaPesertaBaru.safeParse({ tenaga: ["a1"], tahun: "2027" }))).toEqual(["tahun"]);
  });
  it("perubahan peserta: status dikenal, baris tidak ganda", () => {
    expect(skemaPesertaUbah.safeParse({ peserta: [{ id: "a1", versi: 1, status: "SUDAH" }] }).success).toBe(true);
    expect(skemaPesertaUbah.safeParse({ peserta: [{ id: "a1", versi: 1, status: "LULUS" }] }).success).toBe(false);
    expect(skemaPesertaUbah.safeParse({ peserta: [{ id: "a1", versi: 1 }, { id: "a1", versi: 2 }] }).success).toBe(false);
    expect(skemaPesertaUbah.safeParse({ peserta: [] }).success).toBe(false);
  });
  it("alasan boleh tidak dikirim", () => {
    expect(skemaPesertaHapus.parse({ versi: 3 })).toEqual({ versi: 3, alasan: "" });
  });
});

describe("riwayat", () => {
  it("menggabungkan orang yang perubahannya sama", () => {
    const sudah = { status: ["BELUM", "SUDAH"] as [string, string] };
    const peserta = kelompokkanPerubahan([
      { nama: "Ani", ubah: sudah },
      { nama: "Budi", ubah: sudah },
      { nama: "Citra", ubah: { status: ["DIJADWALKAN", "SUDAH"], tahun: ["2027", "2026"] } },
    ]);
    expect(kalimatKegiatan("PESERTA_UBAH", { peserta })).toEqual({
      aksi: "Peserta diperbarui",
      keterangan: "",
      perubahan: [
        { kolom: "Status (Ani; Budi)", lama: "Belum", baru: "Sudah" },
        { kolom: "Status (Citra)", lama: "Dijadwalkan", baru: "Sudah" },
        { kolom: "Tahun (Citra)", lama: "2027", baru: "2026" },
      ],
    });
  });
  it("menulis prioritas dan profesinya sebagai kata", () => {
    const r = kalimatKegiatan("PELATIHAN_UBAH", { nama: "Mata dasar", ubah: { prioritas: ["", "TINGGI"], untuk: ["KEDUANYA", "PERAWAT"] } });
    expect(r.keterangan).toBe("Mata dasar");
    expect(r.perubahan).toEqual([
      { kolom: "Prioritas", lama: "Belum dinilai", baru: "Tinggi" },
      { kolom: "Untuk", lama: "Keduanya", baru: "Perawat" },
    ]);
  });
  it("rincian yang rusak tidak membuatnya gagal", () => {
    for (const peserta of [null, "x", [null], [{ nama: "Ani" }], [{ nama: [], ubah: 3 }]]) expect(kalimatKegiatan("PESERTA_UBAH", { peserta }).perubahan).toEqual([]);
  });
  it("isian peserta berupa teks", () => {
    expect(isianPeserta({ status: "BELUM", tahun: 2027, catatan: "" })).toEqual({ status: "BELUM", tahun: "2027", catatan: "" });
  });
});
