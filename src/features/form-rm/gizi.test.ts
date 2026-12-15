import { describe, expect, it } from "vitest";
import {
  bagiLembar,
  barisRuang,
  berubahSetelahTerima,
  bubuhkanTtd,
  cekTtdGizi,
  dietDipilih,
  emptyGiziForm,
  hariKosong,
  isiKosong,
  kekuranganGizi,
  LANGKAH_GIZI,
  lebarTeks,
  MAKS_HARI,
  perluTtd,
  rekapMakan,
  ringkasTanggal,
  ruangPada,
  ruangTerakhir,
  statusLangkahGizi,
  tambahHariGizi,
  tanggalBelumAda,
  tanggalRawat,
  tanggalSah,
  ubahDiet,
  ukuranMuat,
  type GiziData,
  type HariGizi,
  type TandaMakan,
} from "./gizi.constants";
import { definisiForm } from "./registry";
import { giziFormSchema } from "./skema";

const ttd = `data:image/png;base64,${"A".repeat(40)}`;
const leg = (ruang: string, masuk: string, keluar = "") => ({ ruang, ruanganId: "101020201", kelas: "Kelas III", masuk, keluar, dpjp: "" });
const rawat = [leg("INTERNA", "2026-11-18T21:10", "2026-11-20T09:00"), leg("BEDAH", "2026-11-20T09:00", "2026-11-21T14:00")];
const penuh = (v: TandaMakan) => ({ pagi: v, snackPagi: v, siang: v, snackSiang: v, sore: v });
const hari = (tanggal: string, o: Partial<HariGizi> = {}): HariGizi => ({ ...hariKosong(tanggal, "INTERNA / Kelas III"), makan: penuh("ya"), ...o });
const lengkap = (): GiziData => {
  const h = [hari("2026-11-18", { ttd, ttdNama: "Ibu Uji" }), hari("2026-11-19", { makan: penuh("tidak"), ket: "puasa" })];
  return {
    ...emptyGiziForm(),
    perawatan: rawat,
    diagnosa: "Uji",
    jenisDiet: "Lunak",
    ruangKelas: "BEDAH / Kelas III",
    hari: h,
    terimaTanggal: "2026-11-21",
    terimaNama: "Ibu Uji",
    terimaTtd: ttd,
    terimaRekap: rekapMakan(h),
    kepalaNama: "Ns. Uji",
    kepalaTtd: ttd,
  };
};

describe("Bukti Pelayanan Gizi (BP.GIZI)", () => {
  it("hari rawat dari SIMRS: masuk pertama s.d. keluar / hari ini, tidak melewati hari ini", () => {
    expect(tanggalRawat(rawat, "2026-12-15")).toEqual(["2026-11-18", "2026-11-19", "2026-11-20", "2026-11-21"]);
    expect(tanggalRawat([leg("A", "2026-11-30T20:00")], "2026-12-01")).toEqual(["2026-11-30", "2026-12-01"]);
    expect(tanggalRawat(rawat, "2026-11-19")).toEqual(["2026-11-18", "2026-11-19"]);
    expect(tanggalRawat([], "2026-12-15")).toEqual([]);
    expect(tanggalSah("2026-02-30")).toBe(false);
  });

  it("ruang per hari: pindah ruang = dua baris; di luar masa rawat kosong", () => {
    expect(ruangPada(rawat, "2026-11-19")).toBe("INTERNA / Kelas III");
    expect(ruangPada(rawat, "2026-11-20")).toBe("INTERNA / Kelas III\nBEDAH / Kelas III");
    expect(ruangPada(rawat, "2026-12-01")).toBe("");
    expect(ruangTerakhir(rawat)).toBe("BEDAH / Kelas III");
  });

  it("tambah hari: urut, tanpa ganda, tanda yang ada utuh, dibatasi kapasitas", () => {
    const awal = [hari("2026-11-19", { ket: "tetap" })];
    const h = tambahHariGizi(awal, tanggalBelumAda({ perawatan: rawat, hari: awal }, "2026-12-15"), rawat);
    expect(h.map((x) => x.tanggal)).toEqual(["2026-11-18", "2026-11-19", "2026-11-20", "2026-11-21"]);
    expect(h[1]).toBe(awal[0]);
    expect(tambahHariGizi(h, ["2026-11-19", "2026-13-01"], rawat)).toHaveLength(4);
    const lama = [leg("A", "2026-01-01T00:00")];
    expect(tanggalBelumAda({ perawatan: lama, hari: [] }, "2026-12-15")).toHaveLength(MAKS_HARI);
  });

  it("centang sisanya tidak menimpa tanda yang sudah ada", () => {
    expect(isiKosong({ ...penuh(""), pagi: "tidak" }, () => "ya")).toEqual({ ...penuh("ya"), pagi: "tidak" });
  });

  it("jenis diet: saran ditambah / dilepas tanpa menghapus ketikan", () => {
    expect(ubahDiet("", "Lunak")).toBe("Lunak");
    expect(ubahDiet("1700 kkal, lunak", "Rendah Garam")).toBe("1700 kkal, lunak, Rendah Garam");
    expect(ubahDiet("1700 kkal, lunak", "Lunak")).toBe("1700 kkal");
    expect(dietDipilih("Biasa, TKTP", "tktp")).toBe(true);
  });

  it("ringkasan tanggal", () => {
    expect(ringkasTanggal(["2026-11-20", "2026-11-18", "2026-11-19"])).toBe("18–20 Nov");
    expect(ringkasTanggal(["2026-11-30", "2026-12-01", "2026-12-05"])).toBe("30 Nov – 1 Des, 5 Des");
  });

  it("syarat FINAL: lengkap → kosong; hari tanpa makanan tidak perlu tanda tangan", () => {
    const d = lengkap();
    expect(giziFormSchema.safeParse(d).success).toBe(true);
    expect(definisiForm("BP.GIZI")!.syaratFinal(d)).toEqual([]);
    for (const l of LANGKAH_GIZI) expect(statusLangkahGizi(d, l.id, [])).toBe("lengkap");
    expect(perluTtd(d.hari[1])).toBe(false);

    const k = kekuranganGizi({ ...emptyGiziForm(), hari: [hari("2026-11-18"), hariKosong("2026-11-19")] });
    expect(k.makan).toEqual([{ pesan: "Belum dicentang: 19 Nov", tujuan: "gizi-hari-2026-11-19" }]);
    expect(k.ttd[0]).toEqual({ pesan: "Tanda tangan harian: 18 Nov", tujuan: "gizi-ttd-peserta" });
    expect(kekuranganGizi(emptyGiziForm()).makan[0].pesan).toBe("Minimal satu hari pelayanan");
  });

  it("skema menolak tanggal ganda / tak urut, tanda asing, dan tanda tangan tanpa nama", () => {
    const uji = (h: unknown[]) => giziFormSchema.safeParse({ ...emptyGiziForm(), hari: h }).success;
    expect(uji([hari("2026-11-18"), hari("2026-11-19")])).toBe(true);
    expect(uji([hari("2026-11-18"), hari("2026-11-18")])).toBe(false);
    expect(uji([hari("2026-11-19"), hari("2026-11-18")])).toBe(false);
    expect(uji([hari("2026-02-30")])).toBe(false);
    expect(uji([{ ...hari("2026-11-18"), makan: { ...penuh("ya"), pagi: "x" } }])).toBe(false);
    expect(uji([hari("2026-11-18", { ttd })])).toBe(false);
    expect(uji([hari("2026-11-18", { ttdNama: "Uji" })])).toBe(false);
  });

  it("satu goresan untuk hari terpilih + penerimaan; yang lain tidak tersentuh", () => {
    const d = { ...emptyGiziForm(), penandaNama: " Ibu Uji ", hari: [hari("2026-11-18"), hari("2026-11-19"), hari("2026-11-20", { makan: penuh("tidak") })] };
    const a = bubuhkanTtd(d, { tanggal: ["2026-11-18", "2026-11-20"], terima: false }, ttd, "2026-11-21");
    expect(a.hari.map((h) => h.ttdNama)).toEqual(["Ibu Uji", "", ""]);
    expect(a.terimaTtd).toBe("");
    const b = bubuhkanTtd(d, { tanggal: ["2026-11-19"], terima: true }, ttd, "2026-11-21");
    expect(b).toMatchObject({ terimaTtd: ttd, terimaNama: "Ibu Uji", terimaTanggal: "2026-11-21" });
    expect(berubahSetelahTerima(b)).toBe(false);
    expect(berubahSetelahTerima({ ...b, hari: [...b.hari, hari("2026-11-21")] })).toBe(true);
    expect(bubuhkanTtd({ ...d, penandaNama: "" }, { tanggal: ["2026-11-18"], terima: true }, ttd, "2026-11-21").terimaTtd).toBe("");
  });

  it("tanda tangan tersimpan terikat pada catatan makan, nama, dan harinya", () => {
    const lama = { ...lengkap(), hari: [hari("2026-11-18", { ttd: "ttd:1", ttdNama: "Ibu Uji" }), hari("2026-11-19")], terimaTtd: "ttd:2", kepalaTtd: "ttd:3" };
    const ubah = (o: Partial<HariGizi>) => ({ ...lama, hari: [{ ...lama.hari[0], ...o }, lama.hari[1]] });
    expect(cekTtdGizi(lama, lama)).toBeNull();
    expect(cekTtdGizi(lama, ubah({ ruang: "BEDAH", ket: "dilengkapi" }))).toBeNull();
    expect(cekTtdGizi(lama, ubah({ makan: { ...penuh("ya"), sore: "tidak" } }))).toMatch(/18 Nov sudah ditandatangani/);
    expect(cekTtdGizi(lama, ubah({ ttdNama: "Orang Lain" }))).toMatch(/ditandatangani/);
    expect(cekTtdGizi(lama, ubah({ tanggal: "2026-11-17" }))).toMatch(/ditandatangani/);
    // Tanda tangan dibatalkan / baru → boleh.
    expect(cekTtdGizi(lama, ubah({ makan: penuh(""), ttd: "", ttdNama: "" }))).toBeNull();
    expect(cekTtdGizi(lama, ubah({ makan: penuh("tidak"), ttd }))).toBeNull();
    // Referensi tak bisa dipindah ke hari / slot lain.
    expect(cekTtdGizi(lama, { ...lama, hari: [lama.hari[0], { ...lama.hari[1], ttd: "ttd:1", ttdNama: "Ibu Uji" }] })).not.toBeNull();
    expect(cekTtdGizi(lama, { ...lama, terimaTtd: "ttd:1" })).not.toBeNull();
    expect(cekTtdGizi(lama, { ...lama, terimaNama: "Orang Lain" })).not.toBeNull();
    // Sama dengan formulir lain: salah ketik nama kepala ruangan boleh dibetulkan, tanda tangannya tak bisa dipindah.
    expect(cekTtdGizi(lama, { ...lama, kepalaNama: "Ns. Uji, S.Kep" })).toBeNull();
    expect(cekTtdGizi(lama, { ...lama, kepalaTtd: "ttd:2" })).not.toBeNull();
    expect(cekTtdGizi(null, ubah({}))).not.toBeNull();
  });

  it("cetak: 6 hari per lembar, lembar terakhir dipenuhi, minimal satu", () => {
    const n = (j: number) => bagiLembar(Array.from({ length: j }, (_, i) => hari(`2026-11-${10 + i}`)));
    expect([n(0).length, n(6).length, n(7).length]).toEqual([1, 1, 2]);
    expect(n(7)[1].filter(Boolean)).toHaveLength(1);
    expect(n(7)[1]).toHaveLength(6);
  });

  it("cetak: ruang dialirkan ke ≤ 5 baris yang muat, termasuk 90 karakter tanpa spasi", () => {
    for (const s of ["INTERNA / Kelas III", "PERAWATAN ANAK DAN PERINATOLOGI / Kelas III\nRUANG BEDAH SENTRAL / Kelas Utama", "W".repeat(90), ""]) {
      const { pt, baris } = barisRuang(s, 41);
      expect(baris.length).toBeLessThanOrEqual(5);
      for (const b of baris) expect(lebarTeks(b, pt)).toBeLessThanOrEqual(41);
      if (s.length < 90) expect(baris.join("").replace(/\s/g, "")).toBe(s.replace(/\s/g, ""));
    }
    expect(ukuranMuat("Pendek", 100, 1, [12, 10])).toBe(12);
    expect(ukuranMuat("x".repeat(400), 100, 1, [12, 10])).toBe(10);
  });
});
