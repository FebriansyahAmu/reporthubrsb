/**
 * Konstanta laporan **RL 3.8 (SIRS 6) — Rekapitulasi Kegiatan Pelayanan
 * Laboratorium**. Bebas `server-only`: dipakai server (hitung, Excel, PDF) dan
 * klien (label tabel, pemetaan). Analisis SP & keputusan: docs/laporan-rl38.md.
 *
 * Baris formulir disalin dari Juknis SIRS 6.3 hal. 37–41. ID = `master.refrl.ID`
 * (JENISRL 100103, IDJENISRL 108). Kode & nama TIDAK diambil dari refrl: di sana
 * kode 2.10/2.20/3.10 tersimpan "2,1"/"2,2"/"3,1" dan nama baris 12.2–12.6 salah.
 */

/** `master.tindakan.JENIS` = Laboratorium. */
export const JENIS_TINDAKAN_LAB = 8;
/** `master.ruangan.JENIS_KUNJUNGAN` = Laboratorium: hanya tindakan di ruang lab yang dilaporkan. */
export const JK_LABORATORIUM = 4;
/** Penanda unit pemetaan tanpa parameter hasil (seluruh tindakan). */
export const TANPA_PARAMETER = 0;

export type GrupRl38 = {
  no: number;
  nama: string;
  bab: string;
  /** Baris rincian; kosong = grup itu sendiri satu baris (mis. 7 Biakan bakteri). */
  rincian: string[];
  /** ID refrl baris pertama grup. */
  mulai: number;
};

const MOLEKULER = ["PCR", "Real time PCR", "Tes Cepat Molekuler", "Hibridisasi", "Sekuensing", "Metode lainnya"];
const PK = "A. Patologi Klinik";
const MIKRO = "B. Mikrobiologi Klinik";
const PARASIT = "C. Parasitologi Klinik";
const PA = "D. Patologi Anatomi";

/** Baris 23 ada di juknis tetapi tidak punya ID di refrl SIMGOS → ID milik aplikasi. */
export const RL38_OTOPSI = 900;

export const GRUP_RL38: readonly GrupRl38[] = [
  {
    no: 1,
    bab: PK,
    nama: "Hematologi",
    mulai: 1,
    rincian: [
      "Kadar Hemoglobin",
      "Nilai Hematokrit",
      "Hitung Lekosit",
      "Hitung Eritrosit",
      "Hitung Eosinophil",
      "Hitung Jenis Lekosit (%/absolut)",
      "Laju Endap Darah",
      "Hitung Retikulosit",
      "Hitung Trombosit",
    ],
  },
  {
    no: 2,
    bab: PK,
    nama: "Kimia Klinik",
    mulai: 10,
    rincian: [
      "Protein Total",
      "Albumin",
      "Globulin",
      "Bilirubin Total/Direk/Indirek",
      "SGOT/AST",
      "SGPT/ALT",
      "Ureum/BUN",
      "Kreatinin (eGFR)",
      "Asam Urat",
      "Trigliserida",
      "Kolesterol Total",
      "Kolesterol HDL",
      "Kolesterol LDL (direk)",
      "Glukosa Sewaktu/Puasa/2 jam PP",
      "HbA1c",
      "Fosfatase alkali",
      "Gamma GT",
      "LDH",
      "G 6 PD",
      "Amilase",
      "Lipase",
      "Cholinesterase",
      "CK Total - CK MB",
      "SI/TIBC",
      "Elektrolit Darah (Na, K, Cl, Ca, Mg, P)",
      "Analisa Gas Darah",
    ],
  },
  {
    no: 3,
    bab: PK,
    nama: "Imunologi Klinik",
    mulai: 36,
    rincian: [
      "Widal",
      "Antibodi anti SARS-CoV-2",
      "Antigen SARS-CoV-2",
      "Dengue IgG-IgM",
      "HBs Ag",
      "Anti HBs",
      "Anti HBc",
      "Anti HBe",
      "Hbe Ag",
      "Anti HCV",
      "IgM Anti HAV",
      "Anti HIV",
      "NS1 (non structure antigen) Dengue",
      "Tes Antigen Malaria",
      "T3/T4 total",
      "FT3/FT4",
      "TSH",
    ],
  },
  {
    no: 4,
    bab: PK,
    nama: "Urinalisis dan analisis cairan",
    mulai: 53,
    rincian: ["Protein/albumin", "Urobilinogen", "Bilirubin", "Sedimen Urine", "NAPZA Skrining"],
  },
  {
    no: 5,
    bab: PK,
    nama: "Hemostasis",
    mulai: 58,
    rincian: [
      "Masa perdarahan",
      "Masa pembekuan",
      "Masa prothrombin plasma",
      "Masa tromboplastin partial teraktivasi",
      "Masa thrombin",
      "Fibrinogen",
      "D-dimer",
      "Lupus anticoagulant",
    ],
  },
  {
    no: 6,
    bab: MIKRO,
    nama: "Pemeriksaan dahak mikroskopis TBC Bakteri Tahan Asam (Mycobakterium tuberkulosis)",
    mulai: 66,
    rincian: ["Negatif", "1-9", "1+", "2+", "3+", "Tidak Dilakukan"],
  },
  { no: 7, bab: MIKRO, nama: "Biakan dan identifikasi bakteri aerob, serta uji kepekaan terhadap antibiotik", mulai: 72, rincian: [] },
  { no: 8, bab: MIKRO, nama: "Biakan virus dan uji kepekaan terhadap antivirus", mulai: 73, rincian: [] },
  { no: 9, bab: MIKRO, nama: "Biakan dan identifikasi M. tuberculosis dan uji kepekaan terhadap OAT", mulai: 74, rincian: [] },
  {
    no: 10,
    bab: MIKRO,
    nama: "Pemeriksaan berbasis molekuler untuk deteksi virus DNA dan RNA terutama virus Influenza, SARS-CoV 1 dan 2, HIV",
    mulai: 75,
    rincian: MOLEKULER,
  },
  {
    no: 11,
    bab: MIKRO,
    nama: "Pemeriksaan Tes Cepat Molekuler (TCM) untuk TBC dan TBC Resistan Obat (RO)",
    mulai: 81,
    rincian: ["Negatif", "Rif Sen", "Rif Res", "Rif Indet", "Invalid", "Error", "No Result", "Tidak Dilakukan"],
  },
  {
    no: 12,
    bab: MIKRO,
    nama: "Pemeriksaan berbasis molekuler untuk deteksi bakteri aerob, anaerob dan bakteri fastidious lainnya",
    mulai: 89,
    rincian: MOLEKULER,
  },
  {
    no: 13,
    bab: MIKRO,
    nama: "Pemeriksaan berbasis molekuler untuk deteksi gen pengkode resistensi antimikroba",
    mulai: 95,
    rincian: MOLEKULER,
  },
  { no: 14, bab: MIKRO, nama: "Pemeriksaan berbasis molekuler untuk deteksi jamur", mulai: 101, rincian: MOLEKULER },
  {
    no: 15,
    bab: PARASIT,
    nama: "Pemeriksaan Mikroskopis",
    mulai: 107,
    rincian: [
      "Identifikasi cacing, larva/proglottid",
      "Identifikasi arthropoda (tuma, tungau, pinjal, kutu, arachnida, crustacea)",
      "Identifikasi nyamuk, larva nyamuk",
      "Identifikasi lalat dan larva lalat",
    ],
  },
  {
    no: 16,
    bab: PARASIT,
    nama: "Pemeriksaan Jamur",
    mulai: 111,
    rincian: [
      "Pemeriksaan langsung KOH",
      "Pemeriksaan langsung LPCB/tinta India",
      "Pemeriksaan jamur dengan pulasan khusus",
      "Kultur dan identifikasi jamur dari spesimen kulit, rambut, kuku, mukosa, cairan tubuh",
      "Identifikasi jamur dari biakan",
      "Uji kepekaan jamur ragi (manual/semiotomatis)",
      "Uji kepekaan jamur kapang (manual)",
    ],
  },
  {
    no: 17,
    bab: PA,
    nama: "Pemeriksaan tindakan biopsi aspirasi jarum halus dan/atau tindakan kedokteran lainnya",
    mulai: 118,
    rincian: [],
  },
  // refrl 119 "Pemeriksaan Sitopatologi" hanya kepala grup (tak ada di juknis) → mulai 120.
  {
    no: 18,
    bab: PA,
    nama: "Pemeriksaan Sitopatologi",
    mulai: 120,
    rincian: ["Pemeriksaan Pap's Smear", "Pemeriksaan sitologi apus non ginekologi", "Pemeriksaan sitologi cairan"],
  },
  {
    no: 19,
    bab: PA,
    nama: "Pemeriksaan Histopatologi",
    mulai: 123,
    rincian: ["Pemeriksaan jaringan kecil", "Pemeriksaan jaringan sedang", "Pemeriksaan jaringan besar"],
  },
  {
    no: 20,
    bab: PA,
    nama: "Pemeriksaan Imunopatologi",
    mulai: 126,
    rincian: [
      "Pemeriksaan imunohistokimia Payudara",
      "Pemeriksaan imunohistokimia Limfoma",
      "Pemeriksaan imunohistokimia lanjutan (limfoma lanjut, kasus sulit, GIST, PD-L1, ALK, dll)",
      "Pemeriksaan imunositokimia",
      "Pemeriksaan imunofluoresensi (deteksi auto antibodi, deteksi komplek imun pada jaringan kulit dan ginjal, dll)",
    ],
  },
  {
    no: 21,
    bab: PA,
    nama: "Pemeriksaan Patologi Molekuler",
    mulai: 131,
    rincian: ["Deteksi mutasi EGFR", "Deteksi mutasi all-RAS", "Deteksi mutasi BRAF", "Deteksi HPV Genotyping", "ISH", "CISH", "FISH"],
  },
  { no: 22, bab: PA, nama: "Pemeriksaan Potong Beku", mulai: 138, rincian: [] },
  { no: 23, bab: PA, nama: "Pemeriksaan Otopsi Klinik", mulai: RL38_OTOPSI, rincian: [] },
];

export type ButirRl38 = { id: number; kode: string; nama: string; grup: number };

/** Seluruh baris berisi angka pada formulir (urut juknis). */
export const BUTIR_RL38: readonly ButirRl38[] = GRUP_RL38.flatMap((g) =>
  g.rincian.length === 0
    ? [{ id: g.mulai, kode: String(g.no), nama: g.nama, grup: g.no }]
    : g.rincian.map((nama, i) => ({ id: g.mulai + i, kode: `${g.no}.${i + 1}`, nama, grup: g.no })),
);

export const BUTIR_BY_ID: ReadonlyMap<number, ButirRl38> = new Map(BUTIR_RL38.map((b) => [b.id, b]));

type Kisaran = readonly [number, number] | null;

/**
 * Baris yang nilai rata-ratanya bermakna: satu zat, hasil berupa angka. Tidak
 * termasuk baris kualitatif (Widal, HIV, …) dan baris yang mencampur beberapa
 * zat (hitung jenis, bilirubin, CK, SI/TIBC, elektrolit, AGD, T3/T4, FT3/FT4).
 *
 * `[bawah, atas]` = kisaran SANGAT longgar untuk menandai salah ketik (mis.
 * kreatinin 33), bukan nilai rujukan klinis. Nilai di luar kisaran TETAP ikut
 * rata-rata — hanya ditandai agar diperiksa di SIMGOS. null = tanpa penanda.
 */
export const BARIS_RATA: ReadonlyMap<number, Kisaran> = new Map<number, Kisaran>([
  [1, [2, 25]], // Hb g/dL
  [2, [8, 75]], // Ht %
  [3, [0.3, 200]], // lekosit 10³/µL
  [4, [0.8, 10]], // eritrosit 10⁶/µL
  [5, null],
  [7, [0.5, 200]], // LED mm/jam
  [8, null],
  [9, [3, 1500]], // trombosit 10³/µL
  [10, [2, 12]],
  [11, [0.5, 7]],
  [12, [0.5, 8]],
  [14, [1, 5000]],
  [15, [1, 5000]],
  [16, [3, 500]],
  [17, [0.1, 25]], // kreatinin mg/dL
  [18, [0.5, 25]],
  [19, [10, 2000]],
  [20, [30, 700]],
  [21, [5, 150]],
  [22, [5, 500]],
  [23, [20, 900]], // glukosa mg/dL
  [24, [3, 20]],
  [25, null],
  [26, null],
  [27, null],
  [28, null],
  [29, null],
  [30, null],
  [31, null],
  [52, null],
  [58, null],
  [59, null],
  [60, null],
  [61, null],
  [62, null],
  [63, null],
  [64, null],
]);

export const berRata = (rlId: number) => BARIS_RATA.has(rlId);

export const diLuarKisaran = (rlId: number, n: number): boolean => {
  const k = BARIS_RATA.get(rlId);
  return !!k && (n < k[0] || n > k[1]);
};

/**
 * Angka dari teks `layanan.hasil_lab.HASIL`. Tanda `*` (di luar nilai rujukan)
 * dibuang, bukan nilainya: membuang nilai bertanda membuat rata-rata bias.
 * Koma = desimal. 0, kosong, dan "-" = tidak diisi; teks lain = tak terbaca.
 */
export function bacaHasil(teks: string): number | "kosong" | "takTerbaca" {
  const s = teks.replace(/[*\s]/g, "").replace(/[.,]+$/, "");
  if (s === "" || /^-+$/.test(s)) return "kosong";
  if (!/^\d+([.,]\d+)?$/.test(s)) return "takTerbaca";
  const n = Number(s.replace(",", "."));
  return n === 0 ? "kosong" : n;
}

export type SaranRl38 = number | "kecualikan" | null;
type Aturan = readonly [RegExp, SaranRl38];

/** Parameter hasil panel → baris RL. Panel = satu tindakan berisi banyak pemeriksaan. */
const ATURAN_PANEL: readonly { tindakan: RegExp; parameter: readonly Aturan[] }[] = [
  {
    tindakan: /DARAH RUTIN/,
    parameter: [
      [/^WBC/, 3],
      [/^RBC/, 4],
      [/^(HGB|HB)\b/, 1],
      [/^HCT/, 2],
      [/^PLT/, 9],
      [/^(LYM|MID|GRA)/, 6],
    ],
  },
  {
    tindakan: /URINE? RUTIN/,
    parameter: [
      [/ALBUMIN|PROTEIN/, 53],
      [/UROBILIN/, 54],
      [/BILIRUBIN/, 55],
      [/LEUKOSIT|ERITROSIT|SILINDER|EPITEL|BA[CK]?TERI|KRISTAL/, 56],
    ],
  },
  { tindakan: /FE[SC]ES/, parameter: [[/CACING/, 107]] },
  {
    tindakan: /MALARIA/,
    parameter: [
      [/MIKROSKOP|DDR/, "kecualikan"],
      [/RAPID|RDT/, 49],
    ],
  },
];

/**
 * Tindakan → baris RL (semua parameternya ikut). Urutan penting: yang lebih
 * spesifik dulu. "kecualikan" = tidak punya baris di formulir RL 3.8.
 */
const ATURAN_TINDAKAN: readonly Aturan[] = [
  [/RDT MALARIA/, 49],
  [/LAJU ENDAP/, 7],
  [/GOLONGAN DARAH|PIANOTES|PLANO|KEHAMILAN|TROPONI|\bASTO\b|R[H]?EU?MATHOID|\bTPHA\b|SALMONELLA|\bINR\b/, "kecualikan"],
  [/BLOODING|BLEEDING/, 58],
  [/CLOTTING|CLOTHING/, 59],
  [/\bAPTT\b/, 61],
  [/\bPT\b/, 60],
  [/\bTT\b/, 62],
  [/D.?DIMER/, 64],
  [/HBA1C/, 24],
  [/GLUKOSA|GULA DARAH/, 23],
  [/\bHDL\b/, 21],
  [/\bLDL\b/, 22],
  [/[KC]HOLESTEROL|KOLESTEROL/, 20],
  [/TRIGL/, 19],
  [/URIC ACID|ASAM URAT/, 18],
  [/UREUM|\bBUN\b/, 16],
  [/CREATININ|KREATININ/, 17],
  [/\bSGOT\b/, 14],
  [/\bSGPT\b/, 15],
  [/GAMMA GT/, 26],
  [/ALKALI/, 25],
  [/BILL?IRUBIN/, 13],
  [/TOTAL PROTEIN|PROTEIN TOTAL/, 10],
  [/ALBUMIN/, 11],
  [/AMILASE/, 29],
  [/LIPASE/, 30],
  [/\bCK/, 32],
  [/ELEKTROLIT/, 34],
  [/WIDAL/, 36],
  [/\bNS1\b/, 48],
  [/IGG.*IGM/, 39],
  [/HBSAG/, 40],
  [/\bHCV\b/, 45],
  [/\bHIV\b/, 47],
  [/\bTSH/, 52],
  [/\bFT[34]\b/, 51],
  [/\bT[34]\b/, 50],
  [/\bTHC\b|AM(F|PH)ETAMIN|COCAIN|KOKAIN|BENZO|MORPHIN|MORFIN|NAPZA/, 57],
  [/PAP.?SMEAR/, 120],
];

/**
 * Pemetaan BAWAAN satu parameter (atau satu tindakan bila tanpa parameter),
 * dipakai selama belum ditetapkan petugas. null = tak dikenal (biopsi, pewarnaan
 * TB, panel tanpa parameter, …) → butuh keputusan petugas.
 */
export function saranBaris(namaTindakan: string, namaParameter: string | null): SaranRl38 {
  const t = namaTindakan.toUpperCase();
  const panel = /RDT/.test(t) ? undefined : ATURAN_PANEL.find((p) => p.tindakan.test(t));
  if (panel) {
    // Malaria tanpa parameter dikenali dari nama tindakannya ("Malaria (Mikroskopik)").
    const s = (namaParameter ?? (/MALARIA/.test(t) ? t : "")).trim().toUpperCase();
    if (!s) return null;
    return (panel.parameter.find(([re]) => re.test(s)) ?? [null, "kecualikan" as const])[1];
  }
  return ATURAN_TINDAKAN.find(([re]) => re.test(t))?.[1] ?? null;
}
