/**
 * Skor kepatuhan pengimputan per petugas (Fase 2 · K3) — FUNGSI MURNI (tanpa
 * I/O), dipakai server (menghitung) dan UI (menampilkan rumus apa adanya).
 *
 * Skor adalah ALAT BANTU penilaian reward & punishment, bukan keputusan
 * otomatis (PRD §4.4). Prinsip:
 * - Dibandingkan dengan rekan SEPROFESI (perawat vs perawat, dokter vs dokter).
 * - Komponen yang tidak berlaku (mis. dokter tanpa TTV) tidak menghukum —
 *   bobotnya dibagi ulang ke komponen yang berlaku.
 * - Petugas dengan data terlalu sedikit tidak diberi peringkat.
 * - Item tarif pada Tindakan tidak dihitung (lihat `TINDAKAN_TARIF`).
 */

import { formatNumber } from "@/lib/format";
import {
  PROFESI_BIDAN,
  PROFESI_DOKTER,
  PROFESI_PERAWAT,
  TTV_TERLAMBAT_MENIT,
  type KategoriKey,
} from "./kunjungan.constants";

/* ---------------------------------------------------------------- aturan */

export const KOMPONEN_KEYS = ["aktivitas", "kontribusiRi", "ketepatanTtv", "integritas"] as const;
export type KomponenKey = (typeof KOMPONEN_KEYS)[number];

/**
 * Syarat minimal: skor & peringkat (hari aktif, input klinis), komponen TTV
 * (jumlah TTV) & kontribusi RI (hari-pasien RI yang disentuh — keterlibatan
 * insidental di RI, mis. dokter IGD 2–3 hari-pasien, tidak dinilai).
 */
export const SKOR_SYARAT = { hariAktifMin: 3, inputMin: 10, ttvMin: 3, riHariPasienMin: 5 } as const;

/**
 * Proporsi input batal yang membuat integritas = 0 (penalti ringan, PRD §4.4).
 * Median batal 1,3%, p90 6–9% (30 hari, 28 Sep 2026).
 */
export const INTEGRITAS_BATAS = 0.15;

export const KOMPONEN: Record<KomponenKey, { label: string; bobot: number; rumus: string }> = {
  aktivitas: {
    label: "Aktivitas dokumentasi",
    bobot: 35,
    rumus: "Input klinis aktif per hari dinas aktif, dibandingkan dengan rekan seprofesi (persentil 0–100).",
  },
  kontribusiRi: {
    label: "Kontribusi target Rawat Inap",
    bobot: 30,
    rumus:
      "Perawat/Bidan: shift-pasien RI yang diisi CPPT olehnya; Dokter: hari-pasien RI yang divisite (CPPT dokter). " +
      `Per hari dinas aktif, persentil seprofesi. Berlaku bila menangani ≥ ${SKOR_SYARAT.riHariPasienMin} hari-pasien Rawat Inap.`,
  },
  ketepatanTtv: {
    label: "Ketepatan waktu TTV",
    bobot: 20,
    rumus: `Persentase TTV yang disimpan ≤ ${TTV_TERLAMBAT_MENIT} menit setelah waktu pemeriksaan. Berlaku bila ≥ ${SKOR_SYARAT.ttvMin} TTV.`,
  },
  integritas: {
    label: "Integritas input",
    bobot: 15,
    rumus: `100 bila tidak ada input yang dibatalkan; turun linear hingga 0 pada ≥ ${INTEGRITAS_BATAS * 100}% input dibatalkan.`,
  },
};

export type BandKey = "TELADAN" | "BAIK" | "CUKUP" | "PEMBINAAN";
/**
 * Pita skor (urut dari tertinggi). Dua komponen berbobot terbesar bersifat
 * relatif (persentil, median 50) → batas pita disesuaikan dengan skala itu.
 */
export const BAND: readonly { key: BandKey; label: string; min: number }[] = [
  { key: "TELADAN", label: "Teladan", min: 75 },
  { key: "BAIK", label: "Baik", min: 60 },
  { key: "CUKUP", label: "Cukup", min: 40 },
  { key: "PEMBINAAN", label: "Perlu pembinaan", min: 0 },
];
export const bandOf = (skor: number): BandKey => BAND.find((b) => skor >= b.min)!.key;
export const bandLabel = (key: BandKey) => BAND.find((b) => b.key === key)!.label;
/** "Teladan ≥ 75 · Baik 60–74 · Cukup 40–59 · Perlu pembinaan < 40". */
export const BAND_TEKS = BAND.map(
  (b, i) => `${b.label} ${i === 0 ? `≥ ${b.min}` : i === BAND.length - 1 ? `< ${BAND[i - 1].min}` : `${b.min}–${BAND[i - 1].min - 1}`}`,
).join(" · ");

/* ----------------------------------------------------------------- tipe */

/** Metrik mentah satu petugas dalam rentang (semua dari data aktual). */
export type MetrikPetugas = {
  id: string;
  profesi: number | null;
  /** Input AKTIF klinis per kategori (Tindakan = prosedur, tanpa item tarif). */
  perKategori: Record<KategoriKey, number>;
  /** Σ perKategori. */
  klinis: number;
  cpptKeperawatan: number;
  cpptDokter: number;
  /** Item tarif aktif (tidak dihitung ke skor). */
  tarif: number;
  /** Input klinis berstatus batal (STATUS 0). */
  batal: number;
  ttv: number;
  ttvTerlambat: number;
  /** TTV aktif bernilai di luar rentang fisiologis ekstrem — informasi, tidak dinilai. */
  ttvTakWajar: number;
  /** Hari dinas (07.00–07.00) dengan ≥ 1 input apa pun. */
  hariAktif: number;
  pasien: number;
  /** Hari-pasien RI yang disentuh (input apa pun). */
  riHariPasien: number;
  /** Shift-pasien RI dengan CPPT keperawatan oleh petugas ini. */
  riShift: number;
  /** Hari-pasien RI dengan CPPT dokter oleh petugas ini. */
  riVisite: number;
};

/** `skor` 0–100 (null = tidak berlaku); `nilai` = besaran mentah yang dinilai. */
export type Komponen = { skor: number | null; nilai: number | null };

export type SkorPetugas = MetrikPetugas & {
  dinilai: boolean;
  /** Alasan tidak dinilai (data belum cukup). */
  alasan: string | null;
  komponen: Record<KomponenKey, Komponen>;
  skor: number | null;
  band: BandKey | null;
  /** Peringkat di antara petugas seprofesi yang dinilai (1 = terbaik). */
  peringkat: number | null;
  /** Jumlah petugas seprofesi yang dinilai (pembanding persentil). */
  pembanding: number;
};

/* ---------------------------------------------------------------- hitung */

const KOSONG: Komponen = { skor: null, nilai: null };

/** Persentil peringkat tengah: (lebih kecil + ½·sama) / n × 100. `values` memuat `v`. */
function persentil(values: number[], v: number): number {
  let lt = 0;
  let eq = 0;
  for (const x of values) {
    if (x < v) lt++;
    else if (x === v) eq++;
  }
  return Math.round(((lt + 0.5 * eq) / values.length) * 100);
}

/** Besaran kontribusi RI sesuai profesi — null bila tidak berlaku. */
function kontribusiRi(m: MetrikPetugas): number | null {
  if (m.riHariPasien < SKOR_SYARAT.riHariPasienMin) return null;
  if (m.profesi === PROFESI_PERAWAT || m.profesi === PROFESI_BIDAN) return m.riShift;
  if (m.profesi === PROFESI_DOKTER) return m.riVisite;
  return null;
}

/** Tanpa satu pun input (termasuk item tarif & yang dibatalkan) pada rentang & lokasi. */
export const tanpaInput = (m: Pick<MetrikPetugas, "hariAktif">) => m.hariAktif === 0;

function alasanTidakDinilai(m: MetrikPetugas): string | null {
  if (tanpaInput(m)) return "Belum ada input";
  if (m.hariAktif < SKOR_SYARAT.hariAktifMin) return `Aktif < ${SKOR_SYARAT.hariAktifMin} hari dinas`;
  if (m.klinis < SKOR_SYARAT.inputMin) return `Input klinis < ${SKOR_SYARAT.inputMin}`;
  return null;
}

const bulat1 = (n: number) => Math.round(n * 10) / 10;

function perProfesiOf<T extends { profesi: number | null }>(items: T[]): Map<number, T[]> {
  const out = new Map<number, T[]>();
  for (const it of items) {
    const key = it.profesi ?? -1;
    const list = out.get(key);
    if (list) list.push(it);
    else out.set(key, [it]);
  }
  return out;
}

/**
 * Skor semua petugas. Persentil dihitung per profesi di antara petugas yang
 * DINILAI saja. Urutan hasil = urutan masukan.
 */
export function hitungSkor(metrik: MetrikPetugas[]): SkorPetugas[] {
  const grup = perProfesiOf(metrik.filter((m) => !alasanTidakDinilai(m)));

  const aktivitasOf = (m: MetrikPetugas) => m.klinis / m.hariAktif;
  const kontribusiOf = (m: MetrikPetugas) => {
    const k = kontribusiRi(m);
    return k == null ? null : k / m.hariAktif;
  };

  const hasil = metrik.map((m): SkorPetugas => {
    const alasan = alasanTidakDinilai(m);
    const peers = grup.get(m.profesi ?? -1) ?? [];
    if (alasan) {
      return { ...m, dinilai: false, alasan, komponen: { aktivitas: KOSONG, kontribusiRi: KOSONG, ketepatanTtv: KOSONG, integritas: KOSONG }, skor: null, band: null, peringkat: null, pembanding: peers.length };
    }

    const akt = aktivitasOf(m);
    const kon = kontribusiOf(m);
    const konPeers = peers.map(kontribusiOf).filter((x): x is number => x != null);
    // TTV tak wajar TIDAK dinilai: pola sistemik (47% TTV 30 hari bersuhu tanpa koma, mis. 362)
    // → ditampilkan sebagai temuan, bukan hukuman individu.
    const bermasalah = m.batal / Math.max(1, m.klinis + m.batal);

    const komponen: Record<KomponenKey, Komponen> = {
      aktivitas: { skor: persentil(peers.map(aktivitasOf), akt), nilai: bulat1(akt) },
      kontribusiRi: kon == null ? KOSONG : { skor: persentil(konPeers, kon), nilai: bulat1(kon) },
      ketepatanTtv:
        m.ttv >= SKOR_SYARAT.ttvMin
          ? { skor: Math.round(((m.ttv - m.ttvTerlambat) / m.ttv) * 100), nilai: m.ttv - m.ttvTerlambat }
          : KOSONG,
      integritas: {
        skor: Math.round(Math.max(0, 1 - bermasalah / INTEGRITAS_BATAS) * 100),
        nilai: Math.round(bermasalah * 1000) / 10,
      },
    };

    let bobot = 0;
    let total = 0;
    for (const k of KOMPONEN_KEYS) {
      const s = komponen[k].skor;
      if (s == null) continue;
      bobot += KOMPONEN[k].bobot;
      total += KOMPONEN[k].bobot * s;
    }
    const skor = Math.round(total / bobot);
    return { ...m, dinilai: true, alasan: null, komponen, skor, band: bandOf(skor), peringkat: null, pembanding: peers.length };
  });

  // Peringkat per profesi: skor ↓, lalu volume klinis ↓ (penentu seri).
  for (const list of perProfesiOf(hasil.filter((h) => h.dinilai)).values()) {
    list.sort((a, b) => b.skor! - a.skor! || b.klinis - a.klinis);
    list.forEach((h, i) => (h.peringkat = i + 1));
  }
  return hasil;
}

/* ------------------------------------------------ penjelasan (UI & ekspor) */

export const KOMPONEN_PENDEK: Record<KomponenKey, string> = {
  aktivitas: "Aktivitas",
  kontribusiRi: "Kontribusi RI",
  ketepatanTtv: "TTV tepat waktu",
  integritas: "Integritas",
};

const pct = (n: number, d: number) => (d ? `${formatNumber(Math.round((n / d) * 1000) / 10)}%` : "—");
const desimal = (n: number | null) => (n == null ? "—" : formatNumber(n));

/** Dasar angka satu komponen, kalimat utuh — sama persis di profil (UI) dan dokumen ekspor. */
export function nilaiPenjelasan(key: KomponenKey, it: SkorPetugas & { profesiLabel: string }): string {
  const k = it.komponen[key];
  const peer = `${formatNumber(it.pembanding)} ${it.profesiLabel.toLowerCase()}`;
  switch (key) {
    case "aktivitas":
      return `${formatNumber(it.klinis)} input klinis dalam ${formatNumber(it.hariAktif)} hari dinas = ${desimal(k.nilai)}/hari · persentil ${k.skor} dari ${peer}.`;
    case "kontribusiRi": {
      if (k.skor == null) return `Tidak berlaku — menangani ${formatNumber(it.riHariPasien)} hari-pasien RI (syarat ≥ ${SKOR_SYARAT.riHariPasienMin}) atau profesi tanpa target RI.`;
      const n = it.profesi === PROFESI_DOKTER ? `${formatNumber(it.riVisite)} hari-pasien RI divisite (CPPT dokter)` : `${formatNumber(it.riShift)} shift-pasien RI diisi CPPT`;
      return `${n} = ${desimal(k.nilai)}/hari dinas · persentil ${k.skor} dari rekan yang bertugas di RI.`;
    }
    case "ketepatanTtv":
      if (k.skor == null) return `Tidak berlaku — ${formatNumber(it.ttv)} TTV (syarat ≥ ${SKOR_SYARAT.ttvMin}).`;
      return `${formatNumber(it.ttv - it.ttvTerlambat)} dari ${formatNumber(it.ttv)} TTV disimpan tepat waktu (${pct(it.ttv - it.ttvTerlambat, it.ttv)}).`;
    case "integritas":
      return `${formatNumber(it.batal)} dari ${formatNumber(it.klinis + it.batal)} input dibatalkan (${pct(it.batal, it.klinis + it.batal)}).`;
  }
}

/** Komponen terkuat & terlemah (yang berlaku) — ringkasan papan & ekspor. */
export function komponenEkstrem(it: SkorPetugas): { kuat: KomponenKey | null; lemah: KomponenKey | null } {
  const ada = KOMPONEN_KEYS.filter((k) => it.komponen[k].skor != null);
  if (ada.length === 0) return { kuat: null, lemah: null };
  const by = [...ada].sort((a, b) => it.komponen[b].skor! - it.komponen[a].skor!);
  return { kuat: by[0], lemah: by[by.length - 1] };
}

/** Ruas kiri rumus skor terhitung, mis. "(35×62 + 20×90 + 15×100) ÷ 70" (hasilnya `it.skor`); null bila belum dinilai. */
export function rumusTerhitung(it: SkorPetugas): string | null {
  if (!it.dinilai || it.skor == null) return null;
  const berlaku = KOMPONEN_KEYS.filter((k) => it.komponen[k].skor != null);
  const bobot = berlaku.reduce((s, k) => s + KOMPONEN[k].bobot, 0);
  return `(${berlaku.map((k) => `${KOMPONEN[k].bobot}×${it.komponen[k].skor}`).join(" + ")}) ÷ ${bobot}`;
}
