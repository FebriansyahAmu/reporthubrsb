import { emptyTriaseForm, hitungKategori, TRIASE_KATEGORI, type TriaseKat } from "@/features/form-rm/triase.constants";
import type { TriaseForm } from "./form-rm.types";
import { petaCaraDatang } from "./isian.petakan";

/**
 * Tulis-balik RM.04 Triase → SIMGOS `medicalrecord.triage` — RENCANA MURNI (tanpa DB).
 *
 * Disetujui user 18 Des 2026. STRUKTUR tabel SIMGOS tidak pernah diubah: yang
 * ditulis hanya nilai kunci JSON yang SUDAH ADA (atau kunci tingkat atas yang
 * dicantumkan di COMMENT kolom), per kunci (`JSON_SET`), pada baris triase
 * episode yang tertaut.
 *
 * Prinsip:
 *  • Form = sumber; SIMGOS mengikuti. Kolom form KOSONG = "tak berpendapat"
 *    (nilai SIMGOS dibiarkan, tak pernah dikosongkan).
 *  • Nilai yang SETARA tidak ditulis ulang ("97.00" = "97", "36,5" = "36.5",
 *    "08:04:21" = "08:04") → isi otomatis dari SIMRS tak memicu tulis.
 *  • Tipe nilai lama dipertahankan (string tetap string, angka tetap angka).
 *  • Pemeriksaan: hanya kriteria yang MAKNANYA SAMA (PETA_KRITERIA); kategori
 *    hasil → `CHECKED` kolom kategori. Waktu triase & zona (PLAN) TIDAK ditulis
 *    pada pembaruan.
 *  • Episode tanpa baris triase: baris BARU dibuat hanya saat isian FINAL
 *    (`isiTriaseBaru` — kerangka SIMGOS diisi dengan rencana yang sama, plus
 *    waktu triase & zona dari kategori).
 */

/** Kolom JSON `medicalrecord.triage` yang boleh disentuh (daftar putih). */
export const KOLOM_TRIASE = [
  "KEDATANGAN",
  "ANAMNESE",
  "TANDA_VITAL",
  "KASUS",
  "RESUSITASI",
  "EMERGENCY",
  "URGENT",
  "LESS_URGENT",
  "NON_URGENT",
  "DOA",
] as const;
export type KolomTriase = (typeof KOLOM_TRIASE)[number];

export type JsonTriase = Partial<Record<KolomTriase, Record<string, unknown> | null>>;

/** Satu perubahan kunci JSON. `baru` selalu skalar. */
export type UbahTriase = {
  kolom: KolomTriase;
  path: readonly string[];
  lama: unknown;
  baru: string | number;
};

/** Kategori RM.04 (1..5) → kolom kategori SIMRS. */
export const KOLOM_KATEGORI: Record<TriaseKat, KolomTriase> = {
  1: "RESUSITASI",
  2: "EMERGENCY",
  3: "URGENT",
  4: "LESS_URGENT",
  5: "NON_URGENT",
};

/**
 * Kriteria RM.04 ↔ sub-kriteria SIMRS yang MAKNANYA SAMA (kategori sama).
 * Butir yang ambangnya berbeda (mis. napas < 10 vs < 12, 24–30 vs 24–31) atau
 * yang menggabungkan beberapa temuan (Stridor/Gurgling/Snoring) SENGAJA tidak
 * dipetakan — sub-kriteria SIMRS itu dibiarkan apa adanya.
 */
export const PETA_KRITERIA: readonly { id: string; kolom: KolomTriase; path: readonly [string, string] }[] = [
  { id: "1a1", kolom: "RESUSITASI", path: ["JALAN_NAPAS", "SUMBATAN_JALAN_NAPAS_TOTAL"] },
  { id: "1b1", kolom: "RESUSITASI", path: ["PERNAPASAN", "HENTI_NAFAS"] },
  { id: "1c1", kolom: "RESUSITASI", path: ["SIRKULASI", "NADI_TIDAK_TERABA"] },
  { id: "2a2", kolom: "EMERGENCY", path: ["JALAN_NAPAS", "SUMBATAN_JALAN_NAPAS_PARSIAL"] },
  { id: "2b2", kolom: "EMERGENCY", path: ["PERNAPASAN", "DISTRESS_PERNAPASAN"] },
  { id: "2b3", kolom: "EMERGENCY", path: ["PERNAPASAN", "WHEEZING"] },
  { id: "2c2", kolom: "EMERGENCY", path: ["SIRKULASI", "NADI_DIBAWAH_50_ATAU_DIATAS_150_X_PER_MENIT"] },
  { id: "2c3", kolom: "EMERGENCY", path: ["SIRKULASI", "PUCAT"] },
  { id: "2c4", kolom: "EMERGENCY", path: ["SIRKULASI", "AKRAL_DINGIN"] },
  { id: "2d4", kolom: "EMERGENCY", path: ["SIRKULASI", "NYERI_BERAT"] },
  { id: "3a1", kolom: "URGENT", path: ["JALAN_NAPAS", "JALAN_NAPAS_BEBAS"] },
  { id: "3b4", kolom: "URGENT", path: ["PERNAPASAN", "WHEEZING"] },
  { id: "4a1", kolom: "LESS_URGENT", path: ["JALAN_NAPAS", "JALAN_NAPAS_BEBAS"] },
  { id: "5a1", kolom: "NON_URGENT", path: ["JALAN_NAPAS", "JALAN_NAPAS_BEBAS"] },
];

/** TTV form → kunci `TANDA_VITAL` (SpO2 tak ada di tabel triage). */
const PETA_TTV = [
  ["tdSistolik", "SISTOLE"],
  ["tdDiastolik", "DIASTOLE"],
  ["nadi", "FREK_NADI"],
  ["pernapasan", "FREK_NAFAS"],
  ["suhu", "SUHU"],
] as const satisfies readonly (readonly [keyof TriaseForm, string])[];

const PETA_ANAMNESE = [
  ["keluhanUtama", "KELUHAN_UTAMA"],
  ["anamneseTerpimpin", "TERPIMPIN"],
] as const satisfies readonly (readonly [keyof TriaseForm, string])[];

/* ---------------------------------------------------------------- bantu */

const rapat = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : v == null ? "" : String(v).trim());
const angka = (v: unknown): number => {
  const t = rapat(v).replace(",", ".");
  return t === "" ? Number.NaN : Number(t);
};
/** Setara: angka sama (bila keduanya angka), selain itu teks rapat sama. */
function setara(lama: unknown, baru: string | number): boolean {
  const a = angka(lama);
  const b = angka(baru);
  if (Number.isFinite(a) && Number.isFinite(b)) return a === b;
  return rapat(lama) === rapat(baru);
}
const objek = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function ambil(obj: Record<string, unknown> | null | undefined, path: readonly string[]): { induk: boolean; nilai: unknown } {
  let cur: unknown = obj;
  for (let i = 0; i < path.length - 1; i++) {
    if (!objek(cur)) return { induk: false, nilai: undefined };
    cur = cur[path[i]];
  }
  if (!objek(cur)) return { induk: false, nilai: undefined };
  return { induk: true, nilai: cur[path[path.length - 1]] };
}

/** Data tersimpan → bentuk lengkap (isian lama tanpa kolom baru tetap aman). */
export function formTriaseLengkap(data: unknown): TriaseForm {
  return { ...emptyTriaseForm(), ...(objek(data) ? (data as Partial<TriaseForm>) : {}) };
}

/* ---------------------------------------------------------------- rencana */

type Opsi = {
  /** Boleh menambah kunci yang belum ada (hanya kunci tingkat atas yang tercantum di COMMENT kolom). */
  bolehBaru?: boolean;
  /** Bendera 0/1: tipe angka bila kunci belum ada. */
  bendera?: boolean;
};

/**
 * Daftar perubahan yang perlu ditulis agar triase SIMGOS konsisten dengan isian
 * RM.04. Kosong = sudah setara (tak ada UPDATE). Urutan stabil (kolom, kunci).
 */
export function rencanaTulisTriase(form: TriaseForm, simgos: JsonTriase): UbahTriase[] {
  const out: UbahTriase[] = [];

  const usul = (kolom: KolomTriase, path: readonly string[], baru: string | number, opsi: Opsi = {}) => {
    const { induk, nilai } = ambil(simgos[kolom], path);
    if (!induk) return; // struktur JSON tak sesuai → tak disentuh
    if (nilai === undefined && !opsi.bolehBaru) return;
    if (nilai !== undefined && setara(nilai, baru)) return;
    if (out.some((u) => u.kolom === kolom && u.path.join(".") === path.join("."))) return;
    // Pertahankan tipe lama: bendera berangka tetap angka, teks tetap teks.
    const v = typeof nilai === "string" ? String(baru) : typeof nilai === "number" || opsi.bendera ? Number(baru) : baru;
    out.push({ kolom, path, lama: nilai ?? null, baru: v });
  };

  // ---- Kedatangan: waktu tiba + cara datang (dibandingkan dengan makna SIMRS saat ini).
  const waktu = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(form.kedatanganWaktu.trim());
  if (waktu) {
    const lama = ambil(simgos.KEDATANGAN, ["TANGGAL"]).nilai;
    const awalan = `${waktu[1]} ${waktu[2]}`;
    if (!(typeof lama === "string" && lama.startsWith(awalan))) usul("KEDATANGAN", ["TANGGAL"], `${awalan}:00`);
  }
  tulisCaraDatang(form, simgos.KEDATANGAN ?? null, usul);

  // ---- Anamnese & tanda vital (teks; kosong = tak berpendapat).
  for (const [f, k] of PETA_ANAMNESE) if (form[f].trim()) usul("ANAMNESE", [k], form[f].trim());
  for (const [f, k] of PETA_TTV) if (form[f].trim()) usul("TANDA_VITAL", [k], form[f].trim());

  // ---- Jenis kasus.
  if (form.kasus) {
    const trauma = form.kasus === "Trauma";
    usul("KASUS", ["JENIS"], trauma ? 1 : 0, { bolehBaru: true, bendera: true });
    const ll = trauma && form.kecelakaan.includes("Kecelakaan Lalu Lintas") ? 1 : 0;
    const kk = trauma && form.kecelakaan.includes("Kecelakaan Kerja") ? 1 : 0;
    // Kunci kecelakaan hanya ditambah bila bernilai 1 (0 pada kunci yang tak ada = sudah setara).
    usul("KASUS", ["LAKA_LANTAS"], ll, { bolehBaru: ll === 1, bendera: true });
    usul("KASUS", ["KECELAKAAN_KERJA"], kk, { bolehBaru: kk === 1, bendera: true });
  }

  // ---- DOA.
  usul("DOA", ["CHECKED"], form.doa ? 1 : 0, { bendera: true });

  // ---- Kategori & kriteria padanan (hanya bila pemeriksaan RM.04 sudah menghasilkan kategori).
  const kat = hitungKategori(form);
  if (kat) {
    for (const [no, kolom] of Object.entries(KOLOM_KATEGORI)) {
      usul(kolom, ["CHECKED"], Number(no) === kat ? 1 : 0, { bendera: true });
    }
    const dipilih = new Set(form.kriteria);
    for (const p of PETA_KRITERIA) usul(p.kolom, p.path, dipilih.has(p.id) ? 1 : 0, { bendera: true });
  }

  return out;
}

const SENDIRI_RE = /^((datang|os) )?sendiri$|^pribadi$/i;

/**
 * Cara datang: hanya ditulis bila MAKNA SIMRS saat ini (dibaca dengan pemetaan
 * yang sama seperti isi otomatis) berbeda dari pilihan form. "Lain-lain" hanya
 * dipetakan untuk rujukan / dikirim polisi (jenis kedatangan SIMRS 2 / 3).
 */
function tulisCaraDatang(
  form: TriaseForm,
  datang: Record<string, unknown> | null,
  usul: (kolom: KolomTriase, path: readonly string[], baru: string | number, opsi?: Opsi) => void,
) {
  if (!form.caraDatang || !objek(datang)) return;
  const teks = (k: string) => (typeof datang[k] === "string" ? (datang[k] as string) : datang[k] == null ? null : String(datang[k]));
  const kini = petaCaraDatang({ DATANG_ALAT: teks("ALAT_TRANSPORTASI"), DATANG_PENGANTAR: teks("PENGANTAR"), DATANG_JENIS: teks("JENIS") });
  const sama =
    kini.caraDatang === form.caraDatang && (form.caraDatang !== "Lain-lain" || rapat(kini.caraDatangLain).toLowerCase() === rapat(form.caraDatangLain).toLowerCase());
  if (sama) return;

  const alat = rapat(teks("ALAT_TRANSPORTASI"));
  const pengantar = rapat(teks("PENGANTAR"));
  const ambulans = /ambulan/i.test(alat);
  const opsiJenis: Opsi = { bolehBaru: true, bendera: true };
  switch (form.caraDatang) {
    case "Sendiri":
      usul("KEDATANGAN", ["JENIS"], 1, opsiJenis);
      if (!SENDIRI_RE.test(pengantar)) usul("KEDATANGAN", ["PENGANTAR"], "SENDIRI");
      if (ambulans) usul("KEDATANGAN", ["ALAT_TRANSPORTASI"], "");
      break;
    case "Diantar":
      usul("KEDATANGAN", ["JENIS"], 1, opsiJenis);
      if (!pengantar || SENDIRI_RE.test(pengantar)) usul("KEDATANGAN", ["PENGANTAR"], "DIANTAR");
      if (ambulans) usul("KEDATANGAN", ["ALAT_TRANSPORTASI"], "");
      break;
    case "Ambulans":
      usul("KEDATANGAN", ["ALAT_TRANSPORTASI"], "AMBULANS");
      break;
    case "Lain-lain": {
      const lain = form.caraDatangLain;
      if (/rujuk/i.test(lain)) usul("KEDATANGAN", ["JENIS"], 2, opsiJenis);
      else if (/polisi/i.test(lain)) usul("KEDATANGAN", ["JENIS"], 3, opsiJenis);
      break;
    }
  }
}

/* ---------------------------------------------------------------- arsip */

/** Kunci arsip satu perubahan: "TANDA_VITAL.$.SISTOLE". */
export const kunciUbah = (u: Pick<UbahTriase, "kolom" | "path">) => `${u.kolom}.$.${u.path.join(".")}`;

/** Kunci arsip → kolom + path (kebalikan `kunciUbah`); null bila tak sah / di luar daftar putih. */
export function uraiKunci(kunci: string): { kolom: KolomTriase; path: string[] } | null {
  const m = /^([A-Z_]+)\.\$\.([A-Z0-9_.]+)$/.exec(kunci);
  if (!m || !(KOLOM_TRIASE as readonly string[]).includes(m[1])) return null;
  const path = m[2].split(".");
  if (path.some((s) => !SEGMEN_RE.test(s))) return null;
  return { kolom: m[1] as KolomTriase, path };
}

/** Segmen path JSON yang boleh masuk SQL (literal path tak bisa di-bind). */
export const SEGMEN_RE = /^[A-Z0-9_]{1,80}$/;

export type ArsipNilai = Record<string, unknown>;

/**
 * Gabungkan arsip lama dengan perubahan baru: nilai LAMA = yang paling awal
 * (kunci yang sudah tercatat tak ditimpa), nilai BARU = yang terakhir.
 */
export function gabungArsip(
  arsip: { lama: ArsipNilai; baru: ArsipNilai } | null,
  ubah: readonly UbahTriase[],
): { lama: ArsipNilai; baru: ArsipNilai } {
  const lama: ArsipNilai = { ...(arsip?.lama ?? {}) };
  const baru: ArsipNilai = { ...(arsip?.baru ?? {}) };
  for (const u of ubah) {
    const k = kunciUbah(u);
    if (!Object.hasOwn(lama, k)) lama[k] = u.lama;
    baru[k] = u.baru;
  }
  return { lama, baru };
}

/**
 * Rencana PEMULIHAN dari arsip: kunci yang nilai SIMGOS-nya MASIH sama dengan
 * yang dulu kita tulis dikembalikan ke nilai lama. Kunci yang sudah diubah
 * pihak lain sesudahnya dilewati (tak menimpa perubahan orang lain). Kunci
 * yang dulu tak ada (lama null) dikembalikan ke "" / 0 sesuai tipenya.
 */
export function rencanaPulihkan(simgos: JsonTriase, arsip: { lama: ArsipNilai; baru: ArsipNilai }): { ubah: UbahTriase[]; dilewati: string[] } {
  const ubah: UbahTriase[] = [];
  const dilewati: string[] = [];
  for (const [k, ditulis] of Object.entries(arsip.baru)) {
    const p = uraiKunci(k);
    if (!p) continue;
    const { induk, nilai } = ambil(simgos[p.kolom], p.path);
    if (!induk || nilai === undefined) continue;
    if (!(typeof ditulis === "string" || typeof ditulis === "number") || !setara(nilai, ditulis) || typeof nilai !== typeof ditulis) {
      dilewati.push(k);
      continue;
    }
    const asal = arsip.lama[k];
    const kembali = asal == null ? (typeof nilai === "number" ? 0 : "") : typeof asal === "number" || typeof asal === "string" ? asal : null;
    if (kembali === null || (typeof kembali === typeof nilai && kembali === nilai)) continue;
    ubah.push({ kolom: p.kolom, path: p.path, lama: nilai, baru: kembali });
  }
  return { ubah, dilewati };
}

/* ------------------------------------------------- baris baru (saat FINAL) */

/**
 * Kolom JSON yang diisi saat baris triase DIBUAT dari isian FINAL (izin user
 * 18 Des 2026: "saat final akan create triage" bila SIMRS belum punya). Dua
 * kolom terakhir tak pernah diperbarui sesudahnya (tak ada padanan di RM.04).
 */
export const KOLOM_TRIASE_BARU = [...KOLOM_TRIASE, "OBGYN", "KEBUTUHAN_KHUSUS"] as const;
export type KolomTriaseBaru = (typeof KOLOM_TRIASE_BARU)[number];
export type JsonTriaseBaru = Record<KolomTriaseBaru, Record<string, unknown>>;

const nol = (...kunci: string[]) => Object.fromEntries(kunci.map((k) => [k, 0]));
const kosong = (...kunci: string[]) => Object.fromEntries(kunci.map((k) => [k, ""]));

/**
 * Kerangka JSON baris triase PERSIS seperti yang dibuat aplikasi SIMGOS
 * (kunci nyata dari data, bukan dari COMMENT kolom): bendera 0, teks "",
 * KESADARAN = label tetap per kategori. Diisi lewat `rencanaTulisTriase`
 * sehingga pemetaan baris baru = pemetaan pembaruan (satu sumber).
 */
export function kerangkaTriase(): JsonTriaseBaru {
  return {
    KEDATANGAN: { JENIS: 1, TANGGAL: "", PENGANTAR: "", KEPOLISIAN: "", ASAL_RUJUKAN: 0, ALAT_TRANSPORTASI: "" },
    ANAMNESE: kosong("KELUHAN_UTAMA", "TERPIMPIN"),
    TANDA_VITAL: kosong("SISTOLE", "DIASTOLE", "FREK_NADI", "FREK_NAFAS", "SUHU", "SKALA_NYERI", "METODE_UKUR"),
    KASUS: { JENIS: 0, DIMANA: "" },
    RESUSITASI: {
      CHECKED: 0,
      KESADARAN: "Tidak Sadar",
      JALAN_NAPAS: nol("SUMBATAN_JALAN_NAPAS_TOTAL"),
      PERNAPASAN: nol("HENTI_NAFAS", "GASPING_DIBAWAH_12_X_PER_MENIT", "NAPAS_TIDAK_ADEKUAT_DIATAS_40_X_PER_MENIT"),
      SIRKULASI: nol("NADI_TIDAK_TERABA"),
    },
    EMERGENCY: {
      CHECKED: 0,
      KESADARAN: "Tidak Sadar",
      JALAN_NAPAS: nol("SUMBATAN_JALAN_NAPAS_PARSIAL"),
      PERNAPASAN: nol("RONCHI", "GURGLING", "WHEEZING", "DISTRESS_PERNAPASAN", "FREKUENSI_PERNAPASAN_24_SAMPAI_31_X_PER_MENIT"),
      SIRKULASI: nol(
        "PUCAT",
        "SIANOTIK",
        "NYERI_BERAT",
        "AKRAL_DINGIN",
        "KERINGAT_DINGIN",
        "NADI_SANGAT_LEMAH",
        "SPO2_DIBAWAH_90_PERSEN",
        "IRAMA_NADI_TIDAK_TERATUR",
        "TDS_DIBAWAH_80_ATAU_DIATAS_180_MMHG",
        "NADI_DIBAWAH_50_ATAU_DIATAS_150_X_PER_MENIT",
      ),
    },
    URGENT: {
      CHECKED: 0,
      KESADARAN: "Sadar",
      JALAN_NAPAS: nol("JALAN_NAPAS_BEBAS", "CORPUS_ALLIENUM_TANDA2_GANGUAN_NAPAS"),
      PERNAPASAN: nol("RONCHI", "WHEEZING", "RETRAKSI_ATAU_NAPAS_CUPING_HIDUNG", "FREKUENSI_PERNAPASAN_24_SAMPAI_31_X_PER_MENIT"),
      SIRKULASI: nol(
        "NYERI_SEDANG",
        "NADI_TERABA_LEMAH",
        "WARNA_KULIT_NORMAL",
        "SPO2_DIATAS_95_PERSEN",
        "IRAMA_NADI_TIDAK_TERATUR",
        "TDS_80_SAMPAI_100_ATAU_150_SAMPAI_180_MMHG",
        "NADI_50_SAMPAI_59_ATAU_101_SAMPAI_150_X_PER_MENIT",
      ),
    },
    LESS_URGENT: {
      CHECKED: 0,
      KESADARAN: "Sadar",
      JALAN_NAPAS: nol("JALAN_NAPAS_BEBAS"),
      PERNAPASAN: nol("RETRAKSI_ATAU_NAPAS_CUPING_HIDUNG", "FREKUENSI_PERNAPASAN_21_SAMPAI_23_X_PER_MENIT"),
      SIRKULASI: nol(
        "AKRAL_HANGAT",
        "NYERI_RINGAN",
        "NADI_TERABA_KUAT",
        "IRAMA_NADI_TERATUR",
        "SPO2_DIATAS_95_PERSEN",
        "NADI_60_SAMPAI_100_X_PER_MENIT",
        "TDS_DIATAS_100_ATAU_DIBAWAH_150_MMHG",
      ),
    },
    NON_URGENT: {
      CHECKED: 0,
      KESADARAN: "Sadar",
      JALAN_NAPAS: nol("JALAN_NAPAS_BEBAS"),
      PERNAPASAN: nol("TIDAK_ADA_RETRAKSI", "FREKUENSI_PERNAPASAN_12_SAMPAI_20_X_PER_MENIT"),
      SIRKULASI: nol(
        "AKRAL_HANGAT",
        "TIDAK_ADA_NYERI",
        "NADI_TERABA_KUAT",
        "IRAMA_NADI_TERATUR",
        "SPO2_DIATAS_95_PERSEN",
        "TDS_100_KOMA_150_MMHG",
        "NADI_60_SAMPAI_100_X_PER_MENIT",
      ),
    },
    DOA: { CHECKED: 0, KESADARAN: "Pupil Midriasis Total Kaku Mayat" },
    OBGYN: kosong("USIA_GESTASI", "DETAK_JANTUNG", "DILATASI_SERVIKS", "KONTRAKSI_UTERUS"),
    KEBUTUHAN_KHUSUS: kosong("AIRBONE", "DEKONTAMINAN"),
  };
}

/** Zona `PLAN` (master.referensi JENIS 223). */
export const ZONA_PLAN = { merah: 1, kuning: 2, hijau: 3, hitam: 4 } as const;

/**
 * Zona rencana dari isian: DOA → Hitam; selain itu warna kolom kategori di
 * formulir resmi RM.04 (I–II merah, III–IV kuning, V hijau). Null = belum
 * ada kategori (isian FINAL selalu punya — syarat finalisasi).
 */
export function zonaTriase(form: Pick<TriaseForm, "doa" | "kriteria" | "kesadaran">): number | null {
  if (form.doa) return ZONA_PLAN.hitam;
  const kat = hitungKategori(form);
  const warna = TRIASE_KATEGORI.find((k) => k.no === kat)?.warna;
  return warna ? ZONA_PLAN[warna] : null;
}

/** "YYYY-MM-DDTHH:mm" (lokal WITA) → DATETIME SQL "YYYY-MM-DD HH:mm:00"; null bila tak sah. */
export function waktuSql(iso: string): string | null {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(iso.trim());
  return m ? `${m[1]} ${m[2]}:00` : null;
}

function pasang(obj: Record<string, unknown>, path: readonly string[], nilai: unknown) {
  let cur = obj;
  for (const s of path.slice(0, -1)) cur = cur[s] as Record<string, unknown>;
  cur[path[path.length - 1]] = nilai;
}

export type TriaseBaru = {
  json: JsonTriaseBaru;
  /** Zona REF#223 (null bila tak ada kategori). */
  plan: number | null;
  /** Waktu triase (DATETIME SQL lokal); null → waktu server SIMGOS. */
  tanggal: string | null;
  /** Banyaknya kunci yang terisi dari isian. */
  jumlah: number;
};

/** Isi baris triase BARU dari isian RM.04 (kerangka SIMGOS + pemetaan pembaruan). */
export function isiTriaseBaru(form: TriaseForm): TriaseBaru {
  const json = kerangkaTriase();
  const ubah = rencanaTulisTriase(form, json);
  for (const u of ubah) pasang(json[u.kolom], u.path, u.baru);
  return { json, plan: zonaTriase(form), tanggal: waktuSql(form.waktuTriase), jumlah: ubah.length };
}
