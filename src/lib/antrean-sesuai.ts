/**
 * Perencana penyesuaian waktu Task Antrean BPJS — **MURNI** (tanpa I/O, tanpa
 * `server-only`), agar bisa dites deterministik dan dipakai bersama service &
 * komponen client (hanya tipe).
 *
 * Tujuan: untuk antrean yang SUDAH SELESAI (T7 tercatat) namun waktunya TIDAK
 * WAJAR, hitung ulang waktu task hilir agar rentang total kunjungan (task
 * pertama tercatat → T7) menjadi realistis & berurut. Kaidah (ditetapkan user):
 *
 *   • "Jam asli" (task PALING AWAL yang tercatat) DIPERTAHANKAN sebagai jangkar.
 *   • Hanya antrean TIDAK WAJAR yang disesuaikan — yang sudah realistis dibiarkan.
 *   • Total kunjungan: minimal {@link SPAN_MIN_MENIT}, maksimal {@link SPAN_MAKS_MENIT},
 *     target acak ~1 jam.
 *   • T1/T2 yang memang kosong TIDAK diisi (hanya task yang sudah ada diproses).
 *
 * Deterministik: PRNG di-seed dari (antrianId + tanggal) → pratinjau = hasil
 * terap, dan menjalankan ulang menghasilkan rencana yang sama.
 *
 * Catatan waktu: semua string adalah "jam-dinding" ISO tanpa zona
 * ("YYYY-MM-DDTHH:MM:SS"), sama seperti `antrean.mapper.toWallClockIso`. Digit
 * diperlakukan sebagai UTC saat beraritmetika agar tidak bergeser zona.
 */

/** Lantai keras rentang total kunjungan (menit). */
export const SPAN_MIN_MENIT = 30;
/** Plafon keras rentang total kunjungan (menit). */
export const SPAN_MAKS_MENIT = 120;
/** Jendela target acak untuk rentang total saat sebuah antrean ditata ulang. */
export const TARGET_MIN_MENIT = 40;
export const TARGET_MAKS_MENIT = 85;

/**
 * Profil durasi tiap segmen (menit), dikunci oleh TASK_ID sisi-AWAL segmen:
 *  - `wajarMin/wajarMaks`: rentang durasi yang dianggap MASIH WAJAR (untuk deteksi).
 *  - `bobotMin/bobotMaks`: rentang acak dipakai sebagai BOBOT proporsi saat menata
 *    ulang (lalu diskalakan ke target total). Tunggu poli sengaja dominan.
 */
const SEG_CFG: Record<number, { wajarMin: number; wajarMaks: number; bobotMin: number; bobotMaks: number }> = {
  1: { wajarMin: 1, wajarMaks: 20, bobotMin: 1, bobotMaks: 12 }, // T1→T2 tunggu admisi
  2: { wajarMin: 1, wajarMaks: 15, bobotMin: 1, bobotMaks: 8 }, //  T2→T3 layan admisi
  3: { wajarMin: 3, wajarMaks: 80, bobotMin: 15, bobotMaks: 55 }, // T3→T4 tunggu poli (dominan)
  4: { wajarMin: 3, wajarMaks: 45, bobotMin: 10, bobotMaks: 25 }, // T4→T5 layan poli
  5: { wajarMin: 1, wajarMaks: 20, bobotMin: 1, bobotMaks: 8 }, //  T5→T6 tunggu farmasi
  6: { wajarMin: 2, wajarMaks: 45, bobotMin: 8, bobotMaks: 22 }, //  T6→T7 layan farmasi
};
const SEG_FALLBACK = { wajarMin: 1, wajarMaks: 95, bobotMin: 10, bobotMaks: 40 };

function cfg(fromTaskId: number) {
  return SEG_CFG[fromTaskId] ?? SEG_FALLBACK;
}

// --- Waktu jam-dinding (UTC-aman) -----------------------------------------
const pad = (n: number) => String(n).padStart(2, "0");

function wallToMs(wall: string): number {
  return new Date(`${wall}Z`).getTime();
}

function msToWall(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}

/** Selisih menit (b − a), dibulatkan. */
export function menitAntara(aWall: string, bWall: string): number {
  return Math.round((wallToMs(bWall) - wallToMs(aWall)) / 60000);
}

function tambahMenit(wall: string, menit: number): string {
  return msToWall(wallToMs(wall) + menit * 60000);
}

// --- PRNG deterministik (mulberry32) --------------------------------------
function hashSeed(s: string): number {
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bilangan bulat acak dalam [min, max] inklusif. */
function acakInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

// --- Tipe publik ----------------------------------------------------------
export type WaktuTask = { taskId: number; waktu: string | null };

/** Satu task yang waktunya berubah akibat penyesuaian. */
export type RencanaTask = { taskId: number; lama: string; baru: string };

export type AlasanSesuai = "TERBALIK" | "TERLALU_LAMA" | "TERLALU_CEPAT";

export const ALASAN_LABEL: Record<AlasanSesuai, string> = {
  TERBALIK: "Urutan task terbalik",
  TERLALU_LAMA: "Durasi lebih dari 2 jam",
  TERLALU_CEPAT: "Durasi kurang dari 30 menit",
};

export type RencanaAntrean = {
  /** Perlu disesuaikan (tidak wajar) & menghasilkan perubahan. */
  perlu: boolean;
  alasan: AlasanSesuai | null;
  totalLamaMenit: number | null;
  totalBaruMenit: number | null;
  /** Task yang waktunya berubah (TIDAK termasuk jangkar / yang tetap). */
  perubahan: RencanaTask[];
};

const KOSONG: RencanaAntrean = {
  perlu: false,
  alasan: null,
  totalLamaMenit: null,
  totalBaruMenit: null,
  perubahan: [],
};

type Hadir = { taskId: number; waktu: string };

/** Task yang tercatat (waktu != null), urut TASK_ID menaik. */
function tasksHadir(tasks: WaktuTask[]): Hadir[] {
  return tasks
    .filter((t): t is Hadir => !!t.waktu)
    .sort((a, b) => a.taskId - b.taskId);
}

/**
 * Apakah antrean ini TIDAK WAJAR (perlu disesuaikan)? Syarat ditangani: hanya
 * antrean SELESAI (T7 ada) dengan ≥2 task tercatat. Alasan diurutkan: terbalik
 * › terlalu lama › terlalu cepat.
 */
export function deteksiAlasan(tasks: WaktuTask[]): AlasanSesuai | null {
  const hadir = tasksHadir(tasks);
  if (hadir.length < 2) return null;
  if (hadir[hadir.length - 1].taskId !== 7) return null; // belum selesai → lewati

  // Tidak monotonik (sama atau mundur) → terbalik.
  for (let i = 1; i < hadir.length; i++) {
    if (wallToMs(hadir[i].waktu) <= wallToMs(hadir[i - 1].waktu)) return "TERBALIK";
  }
  const total = menitAntara(hadir[0].waktu, hadir[hadir.length - 1].waktu);
  if (total > SPAN_MAKS_MENIT) return "TERLALU_LAMA";
  if (total < SPAN_MIN_MENIT) return "TERLALU_CEPAT";
  return null;
}

/**
 * Susun rencana penyesuaian untuk satu antrean. Mengembalikan {@link KOSONG}
 * bila wajar / tak memenuhi syarat. Jangkar = task paling awal (jam asli
 * dipertahankan); task setelahnya ditata ulang proporsional ke target total acak.
 */
export function rencanakanAntrean(
  antrianId: string,
  tanggal: string,
  tasks: WaktuTask[],
): RencanaAntrean {
  const alasan = deteksiAlasan(tasks);
  if (!alasan) return KOSONG;

  const hadir = tasksHadir(tasks);
  const jangkar = hadir[0];
  const totalLama = menitAntara(jangkar.waktu, hadir[hadir.length - 1].waktu);

  const rng = mulberry32(hashSeed(`${antrianId}|${tanggal}`));

  // Bobot proporsi tiap segmen (dari profil), lalu diskalakan ke target total.
  const bobot: number[] = [];
  for (let i = 0; i < hadir.length - 1; i++) {
    const c = cfg(hadir[i].taskId);
    bobot.push(acakInt(rng, c.bobotMin, c.bobotMaks));
  }
  const totalBobot = bobot.reduce((s, b) => s + b, 0) || bobot.length;
  const target = acakInt(rng, TARGET_MIN_MENIT, TARGET_MAKS_MENIT);

  // Skala → menit per segmen, minimal 1 agar strictly increasing.
  const seg = bobot.map((b) => Math.max(1, Math.round((b / totalBobot) * target)));
  // Koreksi selisih pembulatan ke/ dari segmen terbesar agar jumlah == target.
  let selisih = target - seg.reduce((s, m) => s + m, 0);
  while (selisih !== 0) {
    const idx = pilihIdxPenyesuai(seg, selisih);
    seg[idx] += selisih > 0 ? 1 : -1;
    selisih += selisih > 0 ? -1 : 1;
  }

  // Bangun waktu baru dari jangkar.
  const perubahan: RencanaTask[] = [];
  let kursor = jangkar.waktu;
  for (let i = 1; i < hadir.length; i++) {
    kursor = tambahMenit(kursor, seg[i - 1]);
    const t = hadir[i];
    if (kursor !== t.waktu) perubahan.push({ taskId: t.taskId, lama: t.waktu, baru: kursor });
  }

  return {
    perlu: perubahan.length > 0,
    alasan,
    totalLamaMenit: totalLama,
    totalBaruMenit: target,
    perubahan,
  };
}

/** Pilih indeks segmen untuk menyerap ±1 menit koreksi (terbesar untuk +, >1 untuk −). */
function pilihIdxPenyesuai(seg: number[], selisih: number): number {
  let idx = 0;
  for (let i = 1; i < seg.length; i++) {
    if (selisih > 0 ? seg[i] > seg[idx] : seg[i] > seg[idx] && seg[i] > 1) idx = i;
  }
  return idx;
}

// ===========================================================================
// Bentuk hasil API (client-safe) — dipakai bersama service (server) & komponen.
// ===========================================================================
export type SesuaiPerubahanTask = { taskId: number; lama: string; baru: string };

export type SesuaiRingkasAntrean = {
  antrian: string;
  namaPasien: string | null;
  poli: string | null;
  alasan: AlasanSesuai;
  alasanLabel: string;
  totalLamaMenit: number | null;
  totalBaruMenit: number | null;
  jumlahBaris: number;
  perubahan: SesuaiPerubahanTask[];
};

export type SesuaiPreview = {
  tanggal: string;
  totalSelesai: number;
  totalPerlu: number;
  totalBaris: number;
  perAlasan: Record<AlasanSesuai, number>;
  antrean: SesuaiRingkasAntrean[];
};

export type SesuaiApplyResult = {
  tanggal: string;
  snapshotId: string | null;
  totalAntrean: number;
  totalBaris: number;
  diterapkan: number;
  dilewati: number;
};

export type SnapshotItem = {
  id: string;
  tanggalKunjungan: string;
  status: string;
  totalAntrean: number;
  totalBaris: number;
  perAlasan: Record<string, number> | null;
  dibuatOlehNama: string | null;
  dipulihkanOlehNama: string | null;
  dipulihkanPada: string | null;
  createdAt: string;
};

export type PulihkanResult = { snapshotId: string; dipulihkan: number; dilewati: number };
