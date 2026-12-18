import { describe, expect, it } from "vitest";
import { emptyTriaseForm } from "@/features/form-rm/triase.constants";
import type { TriaseForm } from "./form-rm.types";
import {
  gabungArsip,
  kunciUbah,
  PETA_KRITERIA,
  rencanaPulihkan,
  rencanaTulisTriase,
  uraiKunci,
  type JsonTriase,
  type UbahTriase,
} from "./triase.simrs";

/** Bentuk JSON nyata `medicalrecord.triage` (kunci dari data produksi), nilai sintetis. */
function simgos(): JsonTriase {
  const sub = (keys: string[]) => Object.fromEntries(keys.map((k) => [k, 0]));
  return {
    KEDATANGAN: { JENIS: 1, TANGGAL: "2026-12-01 08:04:21", PENGANTAR: "KELUARGA", KEPOLISIAN: "", ASAL_RUJUKAN: "", ALAT_TRANSPORTASI: "KENDARAAN PRIBADI" },
    KASUS: { JENIS: 0, DIMANA: "" },
    ANAMNESE: { KELUHAN_UTAMA: "Demam 2 hari", TERPIMPIN: "" },
    TANDA_VITAL: { SUHU: "36,5", SISTOLE: "120", DIASTOLE: "80", FREK_NADI: "88.00", FREK_NAFAS: "20", METODE_UKUR: "VAS", SKALA_NYERI: "2" },
    RESUSITASI: {
      CHECKED: 0,
      KESADARAN: "Tidak Sadar",
      JALAN_NAPAS: sub(["SUMBATAN_JALAN_NAPAS_TOTAL"]),
      PERNAPASAN: sub(["HENTI_NAFAS", "GASPING_DIBAWAH_12_X_PER_MENIT"]),
      SIRKULASI: sub(["NADI_TIDAK_TERABA"]),
    },
    EMERGENCY: {
      CHECKED: 0,
      KESADARAN: "Tidak Sadar",
      JALAN_NAPAS: sub(["SUMBATAN_JALAN_NAPAS_PARSIAL"]),
      PERNAPASAN: sub(["WHEEZING", "DISTRESS_PERNAPASAN", "GURGLING"]),
      SIRKULASI: sub(["PUCAT", "AKRAL_DINGIN", "NYERI_BERAT", "NADI_DIBAWAH_50_ATAU_DIATAS_150_X_PER_MENIT"]),
    },
    URGENT: {
      CHECKED: 1,
      KESADARAN: "Sadar",
      JALAN_NAPAS: { JALAN_NAPAS_BEBAS: 1, CORPUS_ALLIENUM_TANDA2_GANGUAN_NAPAS: 0 },
      PERNAPASAN: sub(["WHEEZING", "RONCHI"]),
      SIRKULASI: { ...sub(["NYERI_SEDANG"]), TDS_80_SAMPAI_100_ATAU_150_SAMPAI_180_MMHG: 1 },
    },
    LESS_URGENT: { CHECKED: 0, KESADARAN: "Sadar", JALAN_NAPAS: sub(["JALAN_NAPAS_BEBAS"]), PERNAPASAN: {}, SIRKULASI: {} },
    NON_URGENT: { CHECKED: 0, KESADARAN: "Sadar", JALAN_NAPAS: sub(["JALAN_NAPAS_BEBAS"]), PERNAPASAN: {}, SIRKULASI: {} },
    DOA: { CHECKED: 0, KESADARAN: "Pupil Midriasis Total Kaku Mayat" },
  };
}

/** Form yang SETARA dengan `simgos()` (seperti hasil isi otomatis) + kategori III. */
function formSetara(ubah: Partial<TriaseForm> = {}): TriaseForm {
  return {
    ...emptyTriaseForm(),
    kedatanganWaktu: "2026-12-01T08:04",
    caraDatang: "Diantar",
    keluhanUtama: "Demam 2 hari",
    kasus: "Non Trauma",
    tdSistolik: "120",
    tdDiastolik: "80",
    nadi: "88",
    suhu: "36.5",
    pernapasan: "20",
    kriteria: ["3a1"],
    ...ubah,
  };
}

const kunci = (u: UbahTriase[]) => u.map(kunciUbah).sort();
const nilai = (u: UbahTriase[], k: string) => u.find((x) => kunciUbah(x) === k)?.baru;

describe("rencanaTulisTriase", () => {
  it("isian setara dengan SIMRS (hasil isi otomatis) → tak ada yang ditulis", () => {
    expect(rencanaTulisTriase(formSetara(), simgos())).toEqual([]);
  });

  it("form kosong tak pernah mengosongkan SIMRS (kecuali DOA = pernyataan eksplisit)", () => {
    const u = rencanaTulisTriase(emptyTriaseForm(), simgos());
    expect(u).toEqual([]);
  });

  it("TTV berubah → hanya kunci yang berubah, tipe teks dipertahankan", () => {
    const u = rencanaTulisTriase(formSetara({ tdSistolik: "150", suhu: "38,2" }), simgos());
    expect(kunci(u)).toEqual(["TANDA_VITAL.$.SISTOLE", "TANDA_VITAL.$.SUHU"]);
    expect(nilai(u, "TANDA_VITAL.$.SISTOLE")).toBe("150");
    expect(nilai(u, "TANDA_VITAL.$.SUHU")).toBe("38,2");
    expect(u.find((x) => x.path[0] === "SISTOLE")?.lama).toBe("120");
  });

  it("angka setara beda format tidak ditulis ulang (97.00 = 97, 36,5 = 36.5)", () => {
    const s = simgos();
    s.TANDA_VITAL!.FREK_NADI = "97.00";
    expect(rencanaTulisTriase(formSetara({ nadi: "97" }), s)).toEqual([]);
  });

  it("anamnese ditulis ke ANAMNESE.KELUHAN_UTAMA & TERPIMPIN; spasi berlebih dianggap setara", () => {
    const u = rencanaTulisTriase(formSetara({ keluhanUtama: "  Demam   2 hari ", anamneseTerpimpin: "Mual sejak pagi" }), simgos());
    expect(kunci(u)).toEqual(["ANAMNESE.$.TERPIMPIN"]);
    expect(nilai(u, "ANAMNESE.$.TERPIMPIN")).toBe("Mual sejak pagi");
  });

  it("waktu kedatangan: menit sama = setara (detik SIMRS dipertahankan); beda → 'YYYY-MM-DD HH:mm:00'", () => {
    expect(rencanaTulisTriase(formSetara({ kedatanganWaktu: "2026-12-01T08:04" }), simgos())).toEqual([]);
    const u = rencanaTulisTriase(formSetara({ kedatanganWaktu: "2026-12-01T07:50" }), simgos());
    expect(nilai(u, "KEDATANGAN.$.TANGGAL")).toBe("2026-12-01 07:50:00");
  });

  it("kategori hasil → CHECKED kolom kategori (lainnya 0); kriteria padanan ikut", () => {
    const u = rencanaTulisTriase(formSetara({ kriteria: ["2b3", "2c2", "3a1"] }), simgos());
    expect(nilai(u, "EMERGENCY.$.CHECKED")).toBe(1);
    expect(nilai(u, "URGENT.$.CHECKED")).toBe(0);
    expect(nilai(u, "EMERGENCY.$.PERNAPASAN.WHEEZING")).toBe(1);
    expect(nilai(u, "EMERGENCY.$.SIRKULASI.NADI_DIBAWAH_50_ATAU_DIATAS_150_X_PER_MENIT")).toBe(1);
    // URGENT.JALAN_NAPAS_BEBAS sudah 1 dan 3a1 tercentang → tak berubah.
    expect(kunci(u)).not.toContain("URGENT.$.JALAN_NAPAS.JALAN_NAPAS_BEBAS");
    // Sub-kriteria tanpa padanan (TDS SIMRS) tak disentuh.
    expect(kunci(u).some((k) => k.includes("TDS_"))).toBe(false);
    // Bendera tetap angka.
    expect(u.every((x) => !x.kolom.endsWith("URGENT") || typeof x.baru === "number")).toBe(true);
  });

  it("kriteria padanan yang tak dicentang di form di-nolkan (form = sumber)", () => {
    const s = simgos();
    (s.EMERGENCY!.SIRKULASI as Record<string, number>).PUCAT = 1;
    const u = rencanaTulisTriase(formSetara({ kriteria: ["2b3"] }), s);
    expect(nilai(u, "EMERGENCY.$.SIRKULASI.PUCAT")).toBe(0);
  });

  it("belum ada kategori di form → CHECKED & kriteria SIMRS tak disentuh", () => {
    const u = rencanaTulisTriase(formSetara({ kriteria: [] }), simgos());
    expect(u.some((x) => x.path[0] === "CHECKED" && x.kolom !== "DOA")).toBe(false);
  });

  it("kesadaran (GCS) ikut menentukan kategori", () => {
    const u = rencanaTulisTriase(formSetara({ kriteria: [], kesadaran: "1" }), simgos());
    expect(nilai(u, "RESUSITASI.$.CHECKED")).toBe(1);
    expect(nilai(u, "URGENT.$.CHECKED")).toBe(0);
  });

  it("kunci KESADARAN (label tetap SIMRS) tak pernah ditulis", () => {
    const u = rencanaTulisTriase(formSetara({ kriteria: ["1a1", "1c1"] }), simgos());
    expect(u.some((x) => x.path.includes("KESADARAN"))).toBe(false);
  });

  it("DOA dicentang → DOA.CHECKED 1", () => {
    const u = rencanaTulisTriase(formSetara({ doa: true }), simgos());
    expect(nilai(u, "DOA.$.CHECKED")).toBe(1);
  });

  it("kasus trauma + KLL → JENIS 1 dan LAKA_LANTAS ditambah (kunci tercantum di COMMENT)", () => {
    const u = rencanaTulisTriase(formSetara({ kasus: "Trauma", kecelakaan: ["Kecelakaan Lalu Lintas"] }), simgos());
    expect(nilai(u, "KASUS.$.JENIS")).toBe(1);
    expect(nilai(u, "KASUS.$.LAKA_LANTAS")).toBe(1);
    expect(kunci(u)).not.toContain("KASUS.$.KECELAKAAN_KERJA");
  });

  it("struktur JSON tak sesuai / kolom NULL → tak disentuh (tak membuat objek baru)", () => {
    const s = simgos();
    s.TANDA_VITAL = null;
    s.URGENT = { CHECKED: 1 };
    const u = rencanaTulisTriase(formSetara({ tdSistolik: "150", kriteria: ["3a1", "3b4"] }), s);
    expect(u.some((x) => x.kolom === "TANDA_VITAL")).toBe(false);
    expect(kunci(u)).not.toContain("URGENT.$.PERNAPASAN.WHEEZING");
  });

  describe("cara datang (dibandingkan dengan makna SIMRS)", () => {
    it("Diantar = SIMRS (pengantar keluarga) → tak ditulis", () => {
      expect(rencanaTulisTriase(formSetara({ caraDatang: "Diantar" }), simgos())).toEqual([]);
    });
    it("Sendiri → PENGANTAR SENDIRI", () => {
      const u = rencanaTulisTriase(formSetara({ caraDatang: "Sendiri" }), simgos());
      expect(kunci(u)).toEqual(["KEDATANGAN.$.PENGANTAR"]);
      expect(nilai(u, "KEDATANGAN.$.PENGANTAR")).toBe("SENDIRI");
    });
    it("Ambulans → ALAT_TRANSPORTASI AMBULANS", () => {
      const u = rencanaTulisTriase(formSetara({ caraDatang: "Ambulans" }), simgos());
      expect(nilai(u, "KEDATANGAN.$.ALAT_TRANSPORTASI")).toBe("AMBULANS");
    });
    it("Lain-lain rujukan → JENIS 2; teks lain tak dipetakan", () => {
      expect(nilai(rencanaTulisTriase(formSetara({ caraDatang: "Lain-lain", caraDatangLain: "Rujukan puskesmas" }), simgos()), "KEDATANGAN.$.JENIS")).toBe(2);
      expect(rencanaTulisTriase(formSetara({ caraDatang: "Lain-lain", caraDatangLain: "Jalan kaki" }), simgos())).toEqual([]);
    });
  });

  it("peta kriteria hanya ke kolom kategori yang sama dengan kategori RM.04", () => {
    const kolomKat = { 1: "RESUSITASI", 2: "EMERGENCY", 3: "URGENT", 4: "LESS_URGENT", 5: "NON_URGENT" } as const;
    for (const p of PETA_KRITERIA) expect(p.kolom).toBe(kolomKat[Number(p.id[0]) as 1 | 2 | 3 | 4 | 5]);
  });
});

describe("arsip & pemulihan", () => {
  it("kunci arsip bolak-balik dan menolak di luar daftar putih", () => {
    expect(uraiKunci("TANDA_VITAL.$.SISTOLE")).toEqual({ kolom: "TANDA_VITAL", path: ["SISTOLE"] });
    expect(uraiKunci("PLAN.$.X")).toBeNull();
    expect(uraiKunci("TANDA_VITAL.$.SISTOLE'); DROP")).toBeNull();
  });

  it("gabungArsip: nilai lama = paling awal, nilai baru = terakhir", () => {
    const u1: UbahTriase[] = [{ kolom: "TANDA_VITAL", path: ["SISTOLE"], lama: "120", baru: "130" }];
    const u2: UbahTriase[] = [
      { kolom: "TANDA_VITAL", path: ["SISTOLE"], lama: "130", baru: "150" },
      { kolom: "ANAMNESE", path: ["TERPIMPIN"], lama: "", baru: "Mual" },
    ];
    const g = gabungArsip(gabungArsip(null, u1), u2);
    expect(g.lama).toEqual({ "TANDA_VITAL.$.SISTOLE": "120", "ANAMNESE.$.TERPIMPIN": "" });
    expect(g.baru).toEqual({ "TANDA_VITAL.$.SISTOLE": "150", "ANAMNESE.$.TERPIMPIN": "Mual" });
  });

  it("rencanaPulihkan: kembalikan kunci yang masih = nilai tulisan kita; lewati yang sudah diubah orang lain", () => {
    const s = simgos();
    s.TANDA_VITAL!.SISTOLE = "150"; // masih nilai kita
    s.ANAMNESE!.TERPIMPIN = "Diubah perawat lain"; // sudah diubah sesudahnya
    (s.EMERGENCY as Record<string, unknown>).CHECKED = 1;
    const arsip = {
      lama: { "TANDA_VITAL.$.SISTOLE": "120", "ANAMNESE.$.TERPIMPIN": "", "EMERGENCY.$.CHECKED": 0 },
      baru: { "TANDA_VITAL.$.SISTOLE": "150", "ANAMNESE.$.TERPIMPIN": "Mual", "EMERGENCY.$.CHECKED": 1 },
    };
    const r = rencanaPulihkan(s, arsip);
    expect(r.ubah.map((u) => [kunciUbah(u), u.baru]).sort()).toEqual([
      ["EMERGENCY.$.CHECKED", 0],
      ["TANDA_VITAL.$.SISTOLE", "120"],
    ]);
    expect(r.dilewati).toEqual(["ANAMNESE.$.TERPIMPIN"]);
  });

  it("rencanaPulihkan: kunci yang dulu tak ada dikembalikan ke 0 (bendera)", () => {
    const s = simgos();
    (s.KASUS as Record<string, unknown>).LAKA_LANTAS = 1;
    const r = rencanaPulihkan(s, { lama: { "KASUS.$.LAKA_LANTAS": null }, baru: { "KASUS.$.LAKA_LANTAS": 1 } });
    expect(r.ubah).toEqual([{ kolom: "KASUS", path: ["LAKA_LANTAS"], lama: 1, baru: 0 }]);
  });

  it("tulis lalu pulihkan = kembali persis ke nilai semula (bolak-balik)", () => {
    const awal = simgos();
    const form = formSetara({ tdSistolik: "150", keluhanUtama: "Nyeri dada", kriteria: ["2b3"], caraDatang: "Ambulans" });
    const ubah = rencanaTulisTriase(form, awal);
    // Terapkan ke salinan.
    const sesudah = structuredClone(awal);
    for (const u of ubah) {
      let cur = sesudah[u.kolom] as Record<string, unknown>;
      for (const s of u.path.slice(0, -1)) cur = cur[s] as Record<string, unknown>;
      cur[u.path[u.path.length - 1]] = u.baru;
    }
    expect(rencanaTulisTriase(form, sesudah)).toEqual([]);
    const r = rencanaPulihkan(sesudah, gabungArsip(null, ubah));
    for (const u of r.ubah) {
      let cur = sesudah[u.kolom] as Record<string, unknown>;
      for (const s of u.path.slice(0, -1)) cur = cur[s] as Record<string, unknown>;
      cur[u.path[u.path.length - 1]] = u.baru;
    }
    expect(sesudah).toEqual(awal);
  });
});
