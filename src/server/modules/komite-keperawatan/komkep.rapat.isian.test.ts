import { describe, expect, it } from "vitest";
import {
  buangBarisKosong,
  butirBaru,
  DIKEMBALIKAN,
  gabungHasil,
  isianRapat,
  kunciBaru,
  periksaHasil,
  ringkasPerubahanHasil,
  samaHasil,
  tindakBaru,
  uraiAgenda,
  type ButirIsian,
  type IsianHasil,
  type TindakIsian,
} from "./komkep.rapat.isian";

const butir = (kunci: string, ubah: Partial<ButirIsian> = {}): ButirIsian => ({ kunci, pokok: `Pokok ${kunci}`, pembahasan: "", keputusan: "", ...ubah });
const tindak = (kunci: string, ubah: Partial<TindakIsian> = {}): TindakIsian => ({ kunci, agenda: "a1", uraian: `Tugas ${kunci}`, pj: "Petugas", target: "19/09/2027", tercatat: "", ...ubah });
const AWAL: IsianHasil = {
  notulis: "",
  hadir: [
    { kunci: "p1", kehadiran: "" },
    { kunci: "p2", kehadiran: "" },
  ],
  agenda: [butir("a1"), butir("a2")],
  tindak: [tindak("t1")],
};

describe("gabungHasil", () => {
  it("menggabungkan dua orang yang mengisi bagian berbeda tanpa bentrok", () => {
    const saya = { ...AWAL, agenda: [butir("a1", { pembahasan: "Dibahas panjang" }), butir("a2")] };
    const kini = { ...AWAL, notulis: "Notulis Uji", hadir: AWAL.hadir.map((h) => ({ ...h, kehadiran: "HADIR" })) };
    const { nilai, berubah } = gabungHasil(AWAL, saya, kini);
    expect(nilai.notulis).toBe("Notulis Uji");
    expect(nilai.hadir.every((h) => h.kehadiran === "HADIR")).toBe(true);
    expect(nilai.agenda[0].pembahasan).toBe("Dibahas panjang");
    expect(Object.values(berubah).flat().some((b) => b.bentrok)).toBe(false);
  });
  it("mempertahankan isian saya dan melaporkan bentroknya pada kolom yang sama", () => {
    const saya = { ...AWAL, agenda: [butir("a1", { pembahasan: "Versi saya" }), butir("a2")] };
    const kini = { ...AWAL, agenda: [butir("a1", { pembahasan: "Versi lain", keputusan: "Setuju" }), butir("a2")] };
    const { nilai, berubah } = gabungHasil(AWAL, saya, kini);
    expect(nilai.agenda[0]).toEqual(butir("a1", { pembahasan: "Versi saya", keputusan: "Setuju" }));
    expect(berubah.a1).toEqual([
      { kolom: "pembahasan", kini: "Versi lain", bentrok: true },
      { kolom: "keputusan", kini: "Setuju", bentrok: false },
    ]);
  });
  it("menambah baris orang lain, membiarkan baris baru saya, dan tidak menghidupkan yang saya hapus", () => {
    const saya = { ...AWAL, agenda: [butir("a1"), butir("baruSaya")] };
    const kini = { ...AWAL, agenda: [butir("a1"), butir("a2"), butir("baruLain")] };
    expect(gabungHasil(AWAL, saya, kini).nilai.agenda.map((a) => a.kunci)).toEqual(["a1", "baruSaya", "baruLain"]);
  });
  it("baris yang dihapus orang lain hilang, kecuali yang sudah saya ubah", () => {
    const kini = { ...AWAL, agenda: [], tindak: [] };
    expect(gabungHasil(AWAL, AWAL, kini).nilai).toMatchObject({ agenda: [], tindak: [] });
    const saya = { ...AWAL, agenda: [butir("a1", { pembahasan: "Sudah diketik" }), butir("a2")] };
    expect(gabungHasil(AWAL, saya, kini).nilai.agenda.map((a) => a.kunci)).toEqual(["a1"]);
  });
  it("mengikuti urutan baru orang lain bila saya tidak menggeser apa pun", () => {
    const saya = { ...AWAL, agenda: [butir("a1", { pembahasan: "Sedang diketik" }), butir("baruSaya"), butir("a2")] };
    const kini = { ...AWAL, agenda: [butir("a2"), butir("a1")] };
    const { nilai } = gabungHasil(AWAL, saya, kini);
    expect(nilai.agenda.map((a) => a.kunci)).toEqual(["a2", "a1", "baruSaya"]);
    expect(nilai.agenda[1].pembahasan).toBe("Sedang diketik");
  });
  it("mempertahankan urutan saya bila saya yang menggeser", () => {
    const saya = { ...AWAL, agenda: [butir("a2"), butir("a1")] };
    const kini = { ...AWAL, agenda: [butir("baruLain"), butir("a1"), butir("a2")] };
    expect(gabungHasil(AWAL, saya, kini).nilai.agenda.map((a) => a.kunci)).toEqual(["baruLain", "a2", "a1"]);
  });
  it("mengembalikan butir yang saya buang bila orang lain baru mengisinya, dan melaporkannya", () => {
    const saya = { ...AWAL, agenda: [butir("a1")] };
    const kini = { ...AWAL, agenda: [butir("a1"), butir("a2", { pembahasan: "Baru diketik orang lain" })] };
    const { nilai, berubah } = gabungHasil(AWAL, saya, kini);
    expect(nilai.agenda[1].pembahasan).toBe("Baru diketik orang lain");
    expect(berubah.a2).toEqual([{ kolom: DIKEMBALIKAN, kini: "", bentrok: true }]);
  });
  it("yang saya buang dan tidak disentuh orang lain tetap terbuang", () => {
    const saya = { ...AWAL, agenda: [butir("a1")], tindak: [] };
    const { nilai, berubah } = gabungHasil(AWAL, saya, { ...AWAL, notulis: "Orang lain" });
    expect([nilai.agenda.length, nilai.tindak.length]).toEqual([1, 0]);
    expect(berubah.a2).toBeUndefined();
  });
  it("tindak lanjut yang baru ditandai selesai orang lain dikembalikan", () => {
    const { nilai, berubah } = gabungHasil(AWAL, { ...AWAL, tindak: [] }, { ...AWAL, tindak: [tindak("t1", { tercatat: "SELESAI" })] });
    expect(nilai.tindak).toEqual([tindak("t1", { tercatat: "SELESAI" })]);
    expect(berubah.t1[0].bentrok).toBe(true);
  });
  it("tindak lanjut dari butir yang hilang menjadi di luar agenda, bukan ikut hilang", () => {
    const saya = { ...AWAL, tindak: [tindak("t1", { uraian: "Diubah saya" })] };
    const kini = { ...AWAL, agenda: [butir("a2")], tindak: [] };
    expect(gabungHasil(AWAL, saya, kini).nilai.tindak).toEqual([tindak("t1", { uraian: "Diubah saya", agenda: "" })]);
  });
  it("peserta yang dikeluarkan orang lain tidak ikut lagi walau kehadirannya sudah saya tandai", () => {
    const saya = { ...AWAL, hadir: AWAL.hadir.map((h) => ({ ...h, kehadiran: "HADIR" })) };
    const kini = { ...AWAL, hadir: [{ kunci: "p2", kehadiran: "" }, { kunci: "p3", kehadiran: "" }] };
    expect(gabungHasil(AWAL, saya, kini).nilai.hadir).toEqual([{ kunci: "p2", kehadiran: "HADIR" }, { kunci: "p3", kehadiran: "" }]);
  });
  it("simpan yang jawabannya hilang di jalan tidak menggandakan baris", () => {
    // Baris baru saya sudah tersimpan (kuncinya sama), lalu saya mengirim ulang dari versi lama.
    const saya = { ...AWAL, agenda: [...AWAL.agenda, butir("baru", { pembahasan: "Isi " })] };
    const kini = { ...AWAL, agenda: [...AWAL.agenda, butir("baru", { pembahasan: "Isi" })] };
    const { nilai, berubah } = gabungHasil(AWAL, saya, kini);
    expect(nilai.agenda.map((a) => a.kunci)).toEqual(["a1", "a2", "baru"]);
    expect(berubah).toEqual({});
  });
});

describe("periksaHasil", () => {
  it("lolos bila lengkap", () => expect(periksaHasil(AWAL, "2027-08-19")).toBeNull());
  it("menunjuk baris dan kolom yang salah", () => {
    const g = periksaHasil(
      { ...AWAL, agenda: [butir("a1", { pokok: " - " })], tindak: [tindak("t1", { uraian: "", pj: "", target: "" }), tindak("t2", { target: "18/08/2027" }), tindak("t3", { target: "31/02/2027" })] },
      "2027-08-19",
    );
    expect(Object.keys(g!)).toEqual(["a1", "t1", "t2", "t3"]);
    expect(Object.keys(g!.t1)).toEqual(["uraian", "pj", "target"]);
    expect(g!.t2.target).toContain("sebelum tanggal rapat");
    expect(g!.t3.target).toContain("tidak terbaca");
  });
});

describe("baris baru", () => {
  it("target terisi satu bulan sejak rapat", () => {
    expect(tindakBaru("a1", "2027-08-31").target).toBe("30/09/2027");
    expect(kunciBaru()).toMatch(/^[0-9a-f]{24}$/);
  });
  it("yang dibiarkan kosong tidak dikirim; baris lama yang dikosongkan tetap diperiksa", () => {
    const kosong = butirBaru("k1");
    const isian = { ...AWAL, agenda: [...AWAL.agenda, kosong, butirBaru("k2")], tindak: [...AWAL.tindak, tindakBaru("k1", "2027-08-19", "t8"), tindak("t9", { agenda: "k2" })] };
    const siap = buangBarisKosong(isian, AWAL);
    expect(siap.agenda.map((a) => a.kunci)).toEqual(["a1", "a2", "k2"]);
    expect(siap.tindak.map((t) => t.kunci)).toEqual(["t1", "t9"]);
    const dikosongkan = { ...AWAL, agenda: [butir("a1", { pokok: "" }), butir("a2")] };
    expect(buangBarisKosong(dikosongkan, AWAL).agenda).toHaveLength(2);
  });
});

describe("samaHasil & ringkasPerubahanHasil", () => {
  it("mengabaikan spasi di ujung", () => {
    expect(samaHasil(AWAL, { ...AWAL, notulis: "  " })).toBe(true);
    expect(samaHasil(AWAL, { ...AWAL, notulis: "Ada" })).toBe(false);
  });
  it("menyebut jumlahnya, bukan isinya", () => {
    const baru = { ...AWAL, notulis: "Nama Orang", hadir: [{ kunci: "p1", kehadiran: "HADIR" }, AWAL.hadir[1]], agenda: [butir("a1", { pembahasan: "Rahasia" })], tindak: [] };
    const s = ringkasPerubahanHasil(AWAL, baru);
    expect(s).toBe("notulis, kehadiran 1 peserta, 1 butir agenda, 1 butir agenda dihapus, 1 tindak lanjut dihapus");
    expect(ringkasPerubahanHasil(AWAL, AWAL)).toBe("");
  });
});

describe("uraiAgenda & isianRapat", () => {
  it("satu baris satu pokok, tanpa nomor di depannya", () => {
    expect(uraiAgenda("1. Pembukaan\r\n2) Laporan  subkomite\n\n- Lain-lain\n---\n12 bulan terakhir")).toEqual(["Pembukaan", "Laporan subkomite", "Lain-lain", "12 bulan terakhir"]);
  });
  it("jam ditulis dengan titik, tanggal dengan garis miring", () => {
    const r = isianRapat({ judul: "J", jenis: "RUTIN", penyelenggara: "KOMITE", terbatas: true, tanggal: "2027-08-19", jamMulai: "09:00", jamSelesai: "", tempat: "", pimpinan: "" });
    expect(r).toMatchObject({ jamMulai: "09.00", jamSelesai: "", tanggal: "19/08/2027", terbatas: "ya" });
  });
});
