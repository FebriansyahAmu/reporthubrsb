/**
 * Konstanta laporan indikator rawat inap: **RL 1.2** (SIRS 2011, tahunan) dan
 * **RL 3.1** (SIRS 6.3, bulanan). Bebas `server-only`: dipakai server dan klien.
 *
 * Rumus, nilai ideal, dan pembagian kelompok disalin dari Petunjuk Teknis SIRS
 * Revisi 6.3 hal. 17–18. SP SIMGOS (`LaporanRL12`, `LaporanRL31Revisi`) tidak
 * dipakai: lihat docs/laporan-rl12-rl31.md untuk penyebab angkanya rendah.
 */
import { jenisBed } from "@/features/form-rm/bed";

export type JenisLaporan = "rl12" | "rl31";

export const INFO_LAPORAN: Record<JenisLaporan, { kode: string; judul: string; berkas: string }> = {
  rl12: { kode: "RL 1.2", judul: "RL 1.2 — INDIKATOR PELAYANAN RUMAH SAKIT", berkas: "RL-1.2_Indikator-Pelayanan" },
  rl31: { kode: "RL 3.1", judul: "RL 3.1 (SIRS 6) — INDIKATOR PELAYANAN RAWAT INAP", berkas: "RL-3.1_Indikator-Pelayanan" },
};

/** Baris formulir RL 3.1. */
export const KELOMPOK = [
  { id: "non-intensif", kode: "1", nama: "Non Intensif" },
  { id: "icu", kode: "2", nama: "ICU" },
  { id: "nicu", kode: "3", nama: "NICU" },
  { id: "picu", kode: "4", nama: "PICU" },
  { id: "intensif-lain", kode: "5", nama: "Intensif lainnya" },
] as const;

export type KelompokId = (typeof KELOMPOK)[number]["id"];
export const KELOMPOK_BY_ID = new Map<KelompokId, (typeof KELOMPOK)[number]>(KELOMPOK.map((k) => [k.id, k]));

/** Kode baris rata-rata formulir RL 3.1. */
export const KODE_RATA = "77";

/** Jenis pelayanan RL 3.2 (`master.refrl.ID`) → kelompok RL 3.1; yang tak tercantum = Non Intensif. */
const KELOMPOK_RL32: Record<number, KelompokId> = {
  27: "icu",
  28: "intensif-lain", // HCU
  29: "intensif-lain", // ICCU/ICVCU
  30: "intensif-lain", // RICU
  31: "nicu",
  32: "picu",
};
export const kelompokDariRl32 = (rlId: number): KelompokId => KELOMPOK_RL32[rlId] ?? "non-intensif";

export type KunciIndikator = "bor" | "alos" | "bto" | "toi" | "ndr" | "gdr";

export type InfoIndikator = {
  key: KunciIndikator;
  singkatan: string;
  nama: string;
  satuan: string;
  /** Arti singkat untuk pembaca awam. */
  arti: string;
  /** Rentang ideal juknis; `min` null = hanya batas atas. */
  ideal: { min: number | null; maks: number };
  /** Kalimat nilai ideal, mis. "di bawah 25 per 1.000". */
  teksIdeal: string;
  /** Bentuk ringkas untuk kepala tabel, mis. "< 25‰". */
  idealRingkas: string;
};

/** Enam indikator, urut kolom formulir. Nilai ideal BTO berbeda per bulan dan per tahun. */
export function daftarIndikator(satuan: "bulan" | "tahun"): InfoIndikator[] {
  return [
    { key: "bor", singkatan: "BOR", nama: "Bed Occupancy Rate", satuan: "%", arti: "Tempat tidur yang terpakai", ideal: { min: 60, maks: 85 }, teksIdeal: "60–85%", idealRingkas: "60–85%" },
    { key: "alos", singkatan: "ALOS", nama: "Average Length of Stay", satuan: "hari", arti: "Rata-rata lama dirawat", ideal: { min: 6, maks: 9 }, teksIdeal: "6–9 hari", idealRingkas: "6–9 hari" },
    satuan === "tahun"
      ? { key: "bto", singkatan: "BTO", nama: "Bed Turn Over", satuan: "kali", arti: "Pemakaian tiap tempat tidur", ideal: { min: 40, maks: 50 }, teksIdeal: "40–50 kali setahun", idealRingkas: "40–50 kali" }
      : { key: "bto", singkatan: "BTO", nama: "Bed Turn Over", satuan: "kali", arti: "Pemakaian tiap tempat tidur", ideal: { min: 2, maks: 4 }, teksIdeal: "2–4 kali sebulan", idealRingkas: "2–4 kali" },
    { key: "toi", singkatan: "TOI", nama: "Turn Over Interval", satuan: "hari", arti: "Jeda kosong antar pasien", ideal: { min: 1, maks: 3 }, teksIdeal: "1–3 hari", idealRingkas: "1–3 hari" },
    { key: "ndr", singkatan: "NDR", nama: "Net Death Rate", satuan: "‰", arti: "Meninggal setelah 48 jam", ideal: { min: null, maks: 25 }, teksIdeal: "di bawah 25 per 1.000", idealRingkas: "< 25‰" },
    { key: "gdr", singkatan: "GDR", nama: "Gross Death Rate", satuan: "‰", arti: "Semua pasien meninggal", ideal: { min: null, maks: 45 }, teksIdeal: "paling banyak 45 per 1.000", idealRingkas: "≤ 45‰" },
  ];
}

export type Penilaian = "ideal" | "rendah" | "tinggi";

/** Letak nilai terhadap rentang ideal. NDR harus DI BAWAH 25; batas lain inklusif. */
export function nilaiTerhadapIdeal(info: InfoIndikator, nilai: number): Penilaian {
  if (info.ideal.min != null && nilai < info.ideal.min) return "rendah";
  if (info.key === "ndr" ? nilai >= info.ideal.maks : nilai > info.ideal.maks) return "tinggi";
  return "ideal";
}

/**
 * Cara menghitung hari perawatan. Juknis membolehkan keduanya (RL 3.2 butir 16):
 * - `sensus`: pasien yang bermalam (tanggal keluar − tanggal masuk), sama dengan RL 3.2 ReportHub;
 * - `juknis`: (tanggal keluar − tanggal masuk) + 1, hari pulang ikut dihitung.
 */
export const METODE_HP = ["sensus", "juknis"] as const;
export type MetodeHp = (typeof METODE_HP)[number];
export const LABEL_METODE: Record<MetodeHp, string> = {
  sensus: "Sensus malam",
  juknis: "Hari pulang dihitung",
};
export const KETERANGAN_METODE: Record<MetodeHp, string> = {
  sensus: "tanggal keluar dikurangi tanggal masuk (sensus malam, sama dengan RL 3.2)",
  juknis: "tanggal keluar dikurangi tanggal masuk, ditambah 1 (hari pulang ikut dihitung)",
};

/** Data SIMGOS tersedia sejak 2023. */
export const TAHUN_AWAL_INDIKATOR = 2023;
/** RL 1.2 memuat tiga tahun terakhir (Permenkes 1171/2011, RL 1 butir 13). */
export const JUMLAH_TAHUN_RL12 = 3;

export type SumberTt = "tetapan" | "sensus-simgos" | "master";
export const LABEL_SUMBER_TT: Record<SumberTt, string> = {
  tetapan: "Ditetapkan",
  "sensus-simgos": "Alokasi SIMGOS",
  master: "Master SIMGOS",
};

/** Jenis bed yang tidak termasuk alokasi tempat tidur; null = bed perawatan biasa. */
export function labelBedLain(nama: string | null): string | null {
  const j = jenisBed(nama);
  if (j === "boarding") return "boarding";
  if (j === "titip") return "titip IGD";
  if (j === "ekstra") return "ekstra";
  return /\btransit\b/i.test(nama ?? "") ? "transit" : null;
}

/** Aksi audit perubahan jumlah tempat tidur (tabel `audit_log`). */
export const AKSI_TEMPAT_TIDUR = "laporan.rl31.tempat-tidur";
/** Batas wajar jumlah TT satu ruang. */
export const MAKS_TT = 500;
