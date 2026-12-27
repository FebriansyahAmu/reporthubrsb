/**
 * Konstanta laporan **RL 3.19 (SIRS 6) — Rekapitulasi Cara Bayar**. Bebas
 * `server-only`: dipakai server (hitung, Excel, PDF) dan klien (tabel, pemetaan).
 *
 * Pengganti SP SIMGOS `laporan.LaporanRL319Revisi`, yang selalu nol di instalasi ini
 * karena tabel pemetaannya `master.rl319_penjamin_revisi` kosong. Pemetaan cara bayar
 * kini di DB aplikasi (`rl319_penjamin_peta`); SIMGOS tetap READ-ONLY.
 * Analisis: docs/laporan-rl319.md.
 */

export const JUDUL_RL319 = "RL 3.19 (SIRS 6) — REKAPITULASI CARA BAYAR";
export const KODE_TOTAL = "99";

/** Aksi audit perubahan pemetaan (tabel `audit_log` DB aplikasi). */
export const AKSI_PEMETAAN_RL319 = "laporan.rl319.pemetaan";

/** Jenis kunjungan ruangan SIMGOS (`master.ruangan.JENIS_KUNJUNGAN`). */
export const JK_POLIKLINIK = 1;
export const JK_IGD = 2;
export const JK_RAWAT_INAP = 3;
export const JK_LAB = 4;
export const JK_RADIOLOGI = 5;

export type ButirRl319 = { id: number; kode: string; nama: string };

/** Baris isian formulir. `id` = `master.refrl.ID` (JENISRL 100103, IDJENISRL 119). */
export const BUTIR_RL319: readonly ButirRl319[] = [
  { id: 1, kode: "1", nama: "Membayar Sendiri" },
  { id: 2, kode: "2.1", nama: "Asuransi JKN (BPJS Kesehatan)" },
  { id: 3, kode: "2.2", nama: "Asuransi Pemerintah Daerah (Jamkesda)" },
  { id: 4, kode: "2.3", nama: "Asuransi Pemerintah Lainnya" },
  { id: 5, kode: "2.4", nama: "Asuransi Swasta" },
  { id: 6, kode: "3", nama: "Keringanan (Cost Sharing)" },
  { id: 7, kode: "4.1", nama: "Kartu Sehat" },
  { id: 8, kode: "4.2", nama: "Keterangan Tidak Mampu" },
  { id: 9, kode: "4.3", nama: "Lain-Lain" },
];
export const BUTIR_BY_ID: ReadonlyMap<number, ButirRl319> = new Map(BUTIR_RL319.map((b) => [b.id, b]));

/** Baris judul formulir (tanpa isian), tepat sebelum butir `sebelum`. */
export const KEPALA_RL319: readonly { kode: string; nama: string; sebelum: number }[] = [
  { kode: "2", nama: "Asuransi", sebelum: 2 },
  { kode: "4", nama: "Gratis", sebelum: 7 },
];

export type KunciNilai = "keluar" | "lama" | "rj" | "lab" | "rad" | "lain";

/** Kolom isian formulir (urutan juknis). `rj` = lab + rad + lain. */
export const KOLOM_RL319: readonly { ambil: KunciNilai; grup: "Rawat Inap" | "Rawat Jalan"; header: string; pendek: string }[] = [
  { ambil: "keluar", grup: "Rawat Inap", header: "Jumlah Pasien Keluar", pendek: "Pasien keluar" },
  { ambil: "lama", grup: "Rawat Inap", header: "Jumlah Lama Dirawat", pendek: "Lama dirawat" },
  { ambil: "rj", grup: "Rawat Jalan", header: "Jumlah Pasien Rawat Jalan", pendek: "Jumlah pasien" },
  { ambil: "lab", grup: "Rawat Jalan", header: "Laboratorium", pendek: "Laboratorium" },
  { ambil: "rad", grup: "Rawat Jalan", header: "Radiologi", pendek: "Radiologi" },
  { ambil: "lain", grup: "Rawat Jalan", header: "Lain-lain", pendek: "Lain-lain" },
];

/** ID semu: pendaftaran tanpa baris `pendaftaran.penjamin` di SIMGOS. */
export const PENJAMIN_TIDAK_TERCATAT = 0;
export const NAMA_TIDAK_TERCATAT = "Cara bayar tidak tercatat";

/**
 * Saran baris dari nama cara bayar SIMGOS — pemetaan BAWAAN selama petugas belum
 * menetapkannya. Urutan penting: yang spesifik dulu ("Tanpa Asuransi" sebelum
 * asuransi, BPJS Ketenagakerjaan sebelum BPJS, Kartu Indonesia Sehat sebelum Kartu Sehat).
 */
const ATURAN_SARAN: readonly [RegExp, number][] = [
  [/TANPA ASURANSI|\bUMUM\b|SENDIRI|TUNAI|PRIBADI/, 1],
  [/KETENAGAKERJAAN|\bNAKER\b|JASA ?RAHARJA|ASABRI|TASPEN/, 4],
  [/JAMKESDA|PEMDA|PEMKAB|PEMKOT|PEMPROV|PEMERINTAH DAERAH/, 3],
  [/BPJS|\bJKN\b|\bKIS\b|INDONESIA SEHAT/, 2],
  [/KERINGANAN|COST SHARING/, 6],
  [/KARTU SEHAT/, 7],
  [/TIDAK MAMPU|\bSKTM\b/, 8],
  [/GRATIS/, 9],
  [/SWASTA|INHEALTH/, 5],
];

/** null = tidak ada saran: harus ditetapkan petugas dulu supaya masuk laporan. */
export function saranPenjamin(id: number, nama: string): number | null {
  if (id === PENJAMIN_TIDAK_TERCATAT) return null;
  const n = nama.toUpperCase();
  return ATURAN_SARAN.find(([re]) => re.test(n))?.[1] ?? null;
}
