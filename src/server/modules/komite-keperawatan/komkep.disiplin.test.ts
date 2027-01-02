import { describe, expect, it } from "vitest";
import { bakukanTindakan, hentiDari, memberhentikan, ringkasDisiplin } from "./komkep.disiplin.aturan";
import { BATAS_DISIPLIN, SARAN_TINDAKAN } from "./komkep.disiplin.constants";
import { skemaDisiplinBaru, skemaDisiplinUbah } from "./komkep.disiplin.schema";
import { kalimatRiwayat } from "./komkep.riwayat";

describe("akibat tindakan, dikenali dari bunyinya", () => {
  it("SIP dihentikan bila SIP dicabut atau STR dinonaktifkan, bagaimanapun ditulisnya", () => {
    for (const t of ["SIP dicabut", "Pencabutan SIP", "sip dicabut sementara", "SIP dibekukan", "Pencabutan Surat Izin Praktik"]) expect(hentiDari(t), t).toBe("SIP");
    for (const t of ["STR dinonaktifkan", "Penonaktifan STR 6 bulan", "STR non aktif", "STR nonaktif", "Pencabutan surat tanda registrasi", "STR dan SIP dicabut"]) expect(hentiDari(t), t).toBe("STR");
  });
  it("yang baru peringatan atau usulan, dan yang bukan soal izin, tidak menghentikan SIP", () => {
    for (const t of ["Rekomendasi pencabutan SIP", "Usulan SIP dicabut", "Peringatan SIP akan dicabut", "Teguran karena SIP belum diurus", "Pencabutan kewenangan klinis", "SIP diperpanjang", "Sipir dicabut", ""]) {
      expect(hentiDari(t), t).toBe("");
    }
  });
  it("beberapa tindakan dalam satu isian dibaca satu per satu", () => {
    expect(hentiDari("Teguran tertulis dan SIP dicabut")).toBe("SIP");
    expect(hentiDari("Peringatan keras, STR dinonaktifkan 3 bulan")).toBe("STR");
    expect(hentiDari("Rekomendasi pencabutan SIP dan STR")).toBe("");
    expect(memberhentikan("Penurunan jabatan, lalu pemberhentian")).toBe(true);
    expect(memberhentikan("Teguran tertulis dan pemberhentian dari jabatan")).toBe(false);
  });
  it("dari daftar saran, hanya dua yang menyentuh SIP dan satu yang memberhentikan", () => {
    expect(SARAN_TINDAKAN.filter(hentiDari)).toEqual(["STR dinonaktifkan", "SIP dicabut"]);
    expect(SARAN_TINDAKAN.filter(memberhentikan)).toEqual(["Pemberhentian"]);
  });
  it("pemberhentian orangnya, bukan jabatan, tunjangan, atau sementara", () => {
    for (const t of ["Diberhentikan dengan hormat", "Pemutusan hubungan perjanjian kerja sebagai PPPK", "PHK"]) expect(memberhentikan(t), t).toBe(true);
    for (const t of ["Pemberhentian dari jabatan kepala ruangan", "Pemberhentian sementara", "Pemutusan tunjangan", "Peringatan pemberhentian", "Penurunan golongan"]) {
      expect(memberhentikan(t), t).toBe(false);
    }
  });
});

describe("ringkasan untuk daftar tenaga", () => {
  const t = (tanggal: string, selesai = false) => ({ tanggal, selesai });
  it("tanpa catatan → tidak ada", () => expect(ringkasDisiplin([])).toBeNull());
  it("yang belum selesai: tanggal tindakan terbarunya", () => {
    expect(ringkasDisiplin([t("2026-02-01"), t("2026-12-29"), t("2025-06-01", true)])).toEqual({ berjalan: "2026-12-29", tahun: [2026, 2025] });
    expect(ringkasDisiplin([t("2026-12-29", true), t("2024-03-01")])).toEqual({ berjalan: "2024-03-01", tahun: [2026, 2024] });
  });
  it("semuanya selesai: tetap terhitung pernah", () => expect(ringkasDisiplin([t("2025-06-01", true)])).toEqual({ berjalan: null, tahun: [2025] }));
});

describe("pemeriksa isian", () => {
  const urai = (u: { tindakan?: unknown; keterangan?: unknown }) => skemaDisiplinUbah.safeParse({ tindakan: "Teguran lisan", keterangan: "", versi: 1, ...u });
  const galat = (u: Parameters<typeof urai>[0]) => Object.keys(urai(u).error?.flatten().fieldErrors ?? {});
  it("tindakan wajib berisi huruf atau angka; keterangan boleh kosong", () => {
    expect(galat({})).toEqual([]);
    expect(galat({ tindakan: "" })).toEqual(["tindakan"]);
    expect(galat({ tindakan: " - " })).toEqual(["tindakan"]);
    expect(galat({ tindakan: undefined })).toEqual(["tindakan"]);
  });
  it("spasi dirapikan, ejaan mengikuti saran, yang diketik sendiri tidak diubah", () => {
    expect(urai({ tindakan: "  sip   DICABUT ", keterangan: " Nomor 800/1\r\n enam bulan " }).data).toEqual({ tindakan: "SIP dicabut", keterangan: "Nomor 800/1\nenam bulan", versi: 1, sp2: null });
    expect(bakukanTindakan("Skorsing 3 hari")).toBe("Skorsing 3 hari");
  });
  it("yang lebih panjang dari kolomnya ditolak, bukan dipotong diam-diam", () => {
    expect(galat({ tindakan: "a".repeat(BATAS_DISIPLIN.tindakan) })).toEqual([]);
    expect(galat({ tindakan: "a".repeat(BATAS_DISIPLIN.tindakan + 1), keterangan: "a".repeat(BATAS_DISIPLIN.keterangan + 1) })).toEqual(["tindakan", "keterangan"]);
    for (const s of SARAN_TINDAKAN) expect(s.length).toBeLessThanOrEqual(BATAS_DISIPLIN.tindakan);
  });
  it("ID orang yang aneh ditolak; kolom lain dibuang", () => {
    const isi = { tindakan: "Teguran lisan", keterangan: "", tenagaId: "abc1" };
    expect(skemaDisiplinBaru.safeParse({ ...isi, tenagaId: "../x" }).success).toBe(false);
    expect(skemaDisiplinBaru.parse({ ...isi, henti: "SIP", tanggal: "2020-01-01", selesaiAt: "x" })).toEqual({ ...isi, sp2: null });
  });
});

describe("riwayat", () => {
  it("menyebut tindakannya, alasannya, dan yang diubah", () => {
    expect(kalimatRiwayat("DISIPLIN_UBAH", { isi: { tindakan: "Teguran lisan" }, ubah: { tindakan: ["Teguran lisan", "Teguran tertulis"], keterangan: ["", "Nomor 1"] } })).toEqual({
      aksi: "Tindakan disiplin diperbaiki",
      keterangan: "Teguran lisan",
      perubahan: [
        { kolom: "Tindakan", lama: "Teguran lisan", baru: "Teguran tertulis" },
        { kolom: "Keterangan", lama: "", baru: "Nomor 1" },
      ],
    });
    expect(kalimatRiwayat("DISIPLIN_SELESAI", { isi: { tindakan: "Teguran lisan" }, alasan: "Masanya habis" })).toMatchObject({
      aksi: "Tindakan disiplin ditandai selesai",
      keterangan: "Teguran lisan. Alasan: Masanya habis",
    });
  });
});
