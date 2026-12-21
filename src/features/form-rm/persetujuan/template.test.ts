import { describe, expect, it } from "vitest";
import seed from "../../../../scripts/db/data/template-informasi-rm22.json";
import { informasiKosong, INFORMASI_WAJIB, kurangInformasi, muatSatuLembar, type TabelInformasi } from "./informasi";
import {
  cocokTemplate,
  FORM_TEMPLATE,
  ID_TEMPLATE,
  isiTemplateSchema,
  kelompokkanTemplate,
  pilihanAwal,
  rencanaTemplate,
  terapkanTemplate,
  type IsiTemplate,
  type TemplateInformasi,
} from "./template";

const daftar = seed.template as TemplateInformasi[];

/** Isian dengan diagnosis & dasar diagnosis realistis (±2 baris cetak masing-masing). */
function dasarPasien(): TabelInformasi {
  const t = informasiKosong();
  t.diagnosis = { isi: "WD: Apendisitis akut DD: Kolik ureter kanan, adneksitis kanan, gastroenteritis akut (116 kar)", tanda: false };
  t.dasarDiagnosis = { isi: "Anamnesis nyeri perut kanan bawah 2 hari, demam; nyeri tekan McBurney; leukositosis 15.000/µL; USG", tanda: false };
  return t;
}

describe("seed template RM.22", () => {
  it("untuk formulir yang didukung dan berisi template", () => {
    expect(FORM_TEMPLATE).toContain(seed.formKode);
    expect(daftar.length).toBeGreaterThanOrEqual(50);
  });

  it("kode unik, slug, dan panjang kolom muat di tabel", () => {
    const kode = daftar.map((t) => t.kode);
    expect(new Set(kode).size).toBe(kode.length);
    for (const t of daftar) {
      expect(t.kode).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(t.kode.length).toBeLessThanOrEqual(60);
      expect(t.nama.length).toBeLessThanOrEqual(150);
      expect(t.kelompok.length).toBeLessThanOrEqual(60);
      expect(t.kataKunci.length).toBeLessThanOrEqual(300);
    }
  });

  it.each(daftar.map((t) => [t.kode, t] as const))("%s: isi valid, tanpa diagnosis", (_, t) => {
    expect(isiTemplateSchema.safeParse(t.isi).success).toBe(true);
    expect(Object.keys(t.isi)).not.toContain("diagnosis");
    expect(Object.keys(t.isi)).not.toContain("dasarDiagnosis");
  });

  it.each(daftar.map((t) => [t.kode, t] as const))("%s: baris 3–10 lengkap (hanya diagnosis yang tersisa)", (_, t) => {
    const hasil = terapkanTemplate(informasiKosong(), t.isi, ID_TEMPLATE);
    const wajibKosong = INFORMASI_WAJIB.filter((id) => hasil[id].isi.trim() === "");
    expect(wajibKosong).toEqual(["diagnosis", "dasarDiagnosis"]);
  });

  it.each(daftar.map((t) => [t.kode, t] as const))("%s: memuat risiko bila tindakan tidak dilakukan (UU 17/2023 Ps. 293 (3) f)", (_, t) => {
    expect(t.isi.alternatif).toMatch(/Bila tidak (dilakukan|dioperasi|diangkat|dijahit|dicabut|dibius)/);
  });

  it.each(daftar.map((t) => [t.kode, t] as const))("%s: tetap satu lembar cetak F4 bersama diagnosis pasien", (_, t) => {
    expect(muatSatuLembar(terapkanTemplate(dasarPasien(), t.isi, ID_TEMPLATE))).toBe(true);
  });

  it("nama tindakan muat di kolom tindakan pernyataan (300)", () => {
    for (const t of daftar) expect((t.isi.tindakan ?? "").length).toBeLessThanOrEqual(300);
  });
});

describe("isiTemplateSchema", () => {
  it("menolak kunci di luar baris template (mis. diagnosis)", () => {
    expect(isiTemplateSchema.safeParse({ tindakan: "X", diagnosis: "Y" }).success).toBe(false);
  });
  it("menolak template tanpa isi", () => {
    expect(isiTemplateSchema.safeParse({}).success).toBe(false);
    expect(isiTemplateSchema.safeParse({ tindakan: "   " }).success).toBe(false);
  });
  it("menolak isi melebihi batas kolom isian (1000)", () => {
    expect(isiTemplateSchema.safeParse({ tindakan: "a".repeat(1001) }).success).toBe(false);
  });
});

describe("rencana & terapkan", () => {
  const isi: IsiTemplate = { tindakan: "Apendektomi", indikasi: "Apendisitis akut", risiko: "Perdarahan" };

  function form(): TabelInformasi {
    const t = informasiKosong();
    t.diagnosis = { isi: "Apendisitis akut", tanda: true };
    t.indikasi = { isi: "Apendisitis akut", tanda: true };
    t.risiko = { isi: "Nyeri", tanda: true };
    return t;
  }

  it("status per baris: kosong / sama / beda; baris template kosong diabaikan", () => {
    const r = rencanaTemplate(form(), isi);
    expect(r.map((b) => [b.id, b.status])).toEqual([
      ["tindakan", "kosong"],
      ["indikasi", "sama"],
      ["risiko", "beda"],
    ]);
    expect(r.find((b) => b.id === "risiko")?.isiLama).toBe("Nyeri");
  });

  it("pilihan awal hanya baris kosong (isi petugas tak tertimpa tanpa dipilih)", () => {
    expect([...pilihanAwal(rencanaTemplate(form(), isi))]).toEqual(["tindakan"]);
  });

  it("menerapkan baris terpilih saja; baris berubah dilepas tanda (V), baris sama tetap", () => {
    const awal = form();
    const hasil = terapkanTemplate(awal, isi, ["tindakan", "indikasi", "risiko"]);
    expect(hasil.tindakan).toEqual({ isi: "Apendektomi", tanda: false });
    expect(hasil.indikasi).toEqual({ isi: "Apendisitis akut", tanda: true });
    expect(hasil.risiko).toEqual({ isi: "Perdarahan", tanda: false });
    expect(hasil.diagnosis).toEqual(awal.diagnosis);
    // Tidak memutasi masukan.
    expect(awal.risiko).toEqual({ isi: "Nyeri", tanda: true });
  });

  it("baris tak terpilih tidak disentuh", () => {
    const hasil = terapkanTemplate(form(), isi, ["tindakan"]);
    expect(hasil.risiko).toEqual({ isi: "Nyeri", tanda: true });
  });

  it("tidak pernah mengisi diagnosis walau ada di data (data DB rusak)", () => {
    const rusak = { diagnosis: "Salah" } as unknown as IsiTemplate;
    const hasil = terapkanTemplate(form(), rusak, ["diagnosis" as never]);
    expect(hasil.diagnosis.isi).toBe("Apendisitis akut");
    expect(rencanaTemplate(form(), rusak)).toEqual([]);
  });

  it("setelah diterapkan, kekurangan informasi tinggal tanda (V) yang dilepas", () => {
    const t = daftar.find((x) => x.kode === "apendektomi")!;
    const hasil = terapkanTemplate(dasarPasien(), t.isi, ID_TEMPLATE);
    const kurang = kurangInformasi({ informasi: hasil });
    expect(kurang.every((k) => k.startsWith("Tanda (V)"))).toBe(true);
  });
});

describe("cari & kelompok", () => {
  const t = (kode: string, nama: string, kelompok: string, kataKunci = "", tindakan = ""): TemplateInformasi => ({
    kode,
    nama,
    kelompok,
    kataKunci,
    isi: { tindakan },
  });

  it("cocok tanpa peka huruf besar, diakritik, & tanda baca; semua kata harus ada", () => {
    const sc = t("sc", "Sectio caesarea (operasi sesar)", "Kebidanan & Kandungan", "SC, sesar, caesar");
    expect(cocokTemplate(sc, "SESAR")).toBe(true);
    expect(cocokTemplate(sc, "séctio-caesarea")).toBe(true);
    expect(cocokTemplate(sc, "operasi kebidanan")).toBe(true);
    expect(cocokTemplate(sc, "operasi hernia")).toBe(false);
    expect(cocokTemplate(sc, "   ")).toBe(true);
  });

  it("nama awam di seed bisa ditemukan", () => {
    const temukan = (q: string) => daftar.filter((x) => cocokTemplate(x, q)).map((x) => x.kode);
    expect(temukan("usus buntu")).toContain("apendektomi");
    expect(temukan("sesar")).toContain("sectio-caesarea");
    expect(temukan("bius total")).toContain("anestesi-umum");
    expect(temukan("cabut gigi")).toContain("pencabutan-gigi");
    expect(temukan("wasir")).toContain("hemoroidektomi");
    expect(temukan("KB spiral")).toContain("pemasangan-akdr");
    expect(temukan("susuk")).toContain("pemasangan-implan");
    expect(temukan("hamil di luar kandungan")).toContain("laparotomi-ket");
    expect(temukan("bayi kuning")).toContain("fototerapi");
    expect(temukan("mimisan")).toContain("penanganan-epistaksis");
    expect(temukan("katarak")).toContain("operasi-katarak");
    expect(temukan("keracunan")).toContain("bilas-lambung");
    expect(temukan("ikat pasien")).toContain("restrain");
  });

  it("kelompok seed: tiap kelompok berurutan (tidak terpecah di JSON)", () => {
    const urut = daftar.map((t) => t.kelompok).filter((k, i, a) => i === 0 || a[i - 1] !== k);
    expect(new Set(urut).size).toBe(urut.length);
  });

  it("kelompok mengikuti urutan kemunculan pertama", () => {
    const g = kelompokkanTemplate([t("a", "A", "Bedah"), t("b", "B", "Anestesi"), t("c", "C", "Bedah")]);
    expect(g.map((x) => [x.kelompok, x.template.map((y) => y.kode)])).toEqual([
      ["Bedah", ["a", "c"]],
      ["Anestesi", ["b"]],
    ]);
  });
});
