/**
 * RL 3.11 (SIRS 6) — Rekapitulasi Kegiatan Pelayanan Gigi dan Mulut.
 * Juknis SIRS 6.3 hal. 44–45 (PDF hal. 55–56): dilaporkan TAHUNAN, sumber
 * Poliklinik Gigi dan Mulut. Bebas `server-only` (dipakai layar juga).
 */

export const JUDUL_RL311 = "RL 3.11 (SIRS 6) — KEGIATAN PELAYANAN GIGI DAN MULUT";

export type ButirRl311 = { id: number; kode: string; nama: string };

/** 16 jenis kegiatan; `id` = master.refrl.ID (JENISRL 100103, IDJENISRL 111) = nomor di formulir. */
export const BUTIR_RL311: readonly ButirRl311[] = [
  "Tumpatan Gigi Tetap",
  "Tumpatan Gigi Sulung",
  "Pengobatan Pulpa",
  "Pencabutan Gigi Tetap",
  "Pencabutan Gigi Sulung",
  "Pengobatan Periodontal",
  "Pengobatan Abses",
  "Pembersihan Karang Gigi",
  "Prothese Lengkap",
  "Prothese Sebagian",
  "Prothese Cekat",
  "Orthodonti",
  "Jacket/Bridge",
  "Bedah Mulut",
  "Implan Gigi",
  "Penyakit Mulut",
].map((nama, i) => ({ id: i + 1, kode: String(i + 1), nama }));

export const BUTIR_BY_ID = new Map(BUTIR_RL311.map((b) => [b.id, b]));

/** Baris jumlah di formulir juknis. */
export const KODE_TOTAL = "99";

/** Ruang Poliklinik Gigi dan Mulut: rawat jalan (JENIS_KUNJUNGAN 1), nama memuat salah satu kata ini. */
export const RUANG_GIGI_POLA = "GIGI|MULUT|DENTAL";

/** Asal angka satu baris: tindakan yang dicatat, atau kunjungan dengan diagnosa tertentu. */
export type SumberPeta = "tindakan" | "diagnosa";
export const SUMBER_PETA: readonly SumberPeta[] = ["tindakan", "diagnosa"];

/** master.referensi JENIS 74: 16 = Tindakan Kedokteran Gigi. */
export const JENIS_TINDAKAN_GIGI = 16;

/**
 * Saran pemetaan tindakan dari NAMA-nya (urutan menentukan: yang pertama cocok
 * dipakai). Usulan, perlu dikonfirmasi dokter gigi; petugas bisa mengubahnya di panel.
 * Nama yang dicocokkan sudah huruf besar dengan spasi tunggal.
 */
const ATURAN_TINDAKAN: { pola: RegExp; rl: number | ((nama: string) => number) }[] = [
  { pola: /IMPLAN.*\b(GIGI|DENTAL)\b|\b(GIGI|DENTAL)\b.*IMPLAN/, rl: 15 },
  { pola: /ORTO|ORTHO|BRACKET|BEHEL|KAWAT GIGI/, rl: 12 },
  { pola: /JACKET|BRIDGE|JEMBATAN/, rl: 13 },
  { pola: /MAHKOTA|CROWN|INLAY|ONLAY|GIGI TIRUAN CEKAT|PROT?H?ES[AE] CEKAT/, rl: 11 },
  { pola: /FULL DENTURE|GIGI TIRUAN LENGKAP|\bGTL\b|PROT?H?ES[AE] (LENGKAP|PENUH|FULL)/, rl: 9 },
  { pola: /PROT?H?ES[AE]|DENTURE|GIGI TIRUAN|\bGTSL?\b/, rl: 10 },
  { pola: /PULP|DEVITAL|EUGENOL|MUMIFIKASI|ENDODON|SALURAN AKAR|\bPSA\b|APEKSIFIKASI/, rl: 3 },
  // Juknis: pencabutan biasa, bukan tindakan operatif (odontektomi dll. → Bedah Mulut).
  { pola: /ODONTEKTOMI|ALVEOLEKTOMI|ALVEOLOPLAST|INSISI|INCISI|EKSISI|OPERKULEKTOMI|FRENEKTOMI|FRENOTOMI|KISTA|APIKOEKTOMI|HEMISEKSI|MARSUPIALISASI|BEDAH MULUT/, rl: 14 },
  { pola: /(CABUT|PENCABUTAN|EKSTRAKSI|EXTRAKSI).*\bGIGI\b|\bGIGI\b.*(CABUT|EKSTRAKSI)/, rl: (n) => (/SULUNG/.test(n) ? 5 : 4) },
  { pola: /SCAL+ING|KARANG GIGI|PERIDENTAL/, rl: 8 },
  { pola: /GINGIVEKTOMI|GINGIVOPLAST|PERIODONT|SPLINTING/, rl: 6 },
  // Juknis: tumpatan permanen, amalgam maupun sintetik.
  { pola: /TUMPAT|TAMBAL|KOMPOSIT|AMALGAM|\bGIC\b|GLASS IONOMER|RESTORASI/, rl: (n) => (/SULUNG/.test(n) ? 2 : 1) },
];

export const rapikanNama = (nama: string) => nama.toUpperCase().replace(/\s+/g, " ").trim();

/**
 * Saran baris untuk satu tindakan: nomor baris, "abaikan" (bukan kegiatan gigi,
 * mis. karcis atau konsultasi), atau null (tindakan gigi yang belum ada sarannya).
 */
export function saranTindakan(nama: string, jenis: number): number | "abaikan" | null {
  const n = rapikanNama(nama);
  for (const a of ATURAN_TINDAKAN) if (a.pola.test(n)) return typeof a.rl === "function" ? a.rl(n) : a.rl;
  return jenis === JENIS_TINDAKAN_GIGI ? null : "abaikan";
}

/**
 * Saran baris untuk satu kode diagnosa ICD-10, untuk butir yang di SIMGOS tidak
 * punya tindakan sendiri. Dicocokkan per awalan, urutan menentukan.
 *  - 7 Pengobatan Abses: abses periapikal (K04.6–K04.7), periodontitis akut/abses
 *    periodontal (K05.2), selulitis & abses mulut (K12.2).
 *  - 6 Pengobatan Periodontal: penyakit gusi & jaringan periodontal (K05, K06).
 *  - 16 Penyakit Mulut: kista rongga mulut, rahang, kelenjar liur, stomatitis,
 *    bibir & mukosa, lidah (K09–K14), kandidiasis mulut (B37.0), gingivostomatitis herpes (B00.2).
 * Pulpitis, karies, dan gigi impaksi tidak punya baris diagnosa: penanganannya
 * sudah tercatat sebagai tindakan (pulpa, tumpatan, pencabutan, bedah).
 */
const ATURAN_DIAGNOSA: { awalan: string[]; rl: number }[] = [
  { awalan: ["K04.6", "K04.7", "K05.2", "K12.2"], rl: 7 },
  { awalan: ["K05", "K06"], rl: 6 },
  { awalan: ["K09", "K10", "K11", "K12", "K13", "K14", "B37.0", "B00.2"], rl: 16 },
];

export const rapikanKode = (kode: string) => kode.toUpperCase().replace(/\s+/g, "");

export function saranDiagnosa(kode: string): number | null {
  const k = rapikanKode(kode);
  for (const a of ATURAN_DIAGNOSA) if (a.awalan.some((w) => k.startsWith(w))) return a.rl;
  return null;
}

/**
 * Juknis: pengobatan abses = "tanpa tindakan yang digolongkan tindakan operatif".
 * Kunjungan yang abses-nya ditangani dengan tindakan di baris Bedah Mulut (mis.
 * insisi) tidak dihitung lagi di Pengobatan Abses.
 */
export const DIAGNOSA_GUGUR_OLEH: ReadonlyMap<number, readonly number[]> = new Map([[7, [14]]]);

/** ID tindakan SIMGOS (smallint) atau kode ICD-10 ("K04.7", "K05.30"). */
export const POLA_KODE: Record<SumberPeta, RegExp> = {
  tindakan: /^[1-9]\d{0,4}$/,
  diagnosa: /^[A-Z]\d{2}(\.[0-9A-Z]{1,4})?$/,
};

/** Aksi audit perubahan pemetaan (`audit_log` DB aplikasi). */
export const AKSI_PEMETAAN_RL311 = "laporan.rl311.pemetaan";
