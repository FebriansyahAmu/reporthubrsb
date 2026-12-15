import "server-only";
import { isSimgosConfigured } from "@/server/lib/env";
import type { HakForm } from "@/features/form-rm/hak";
import { kelengkapanDari, statusPasien } from "@/features/form-rm/kelengkapan";
import { saringLeg, type DefinisiForm, type JenisKunjungan, type LegEpisode } from "@/features/form-rm/registry";
import { formBoleh } from "./form-rm.akses";
import { BATAS_LEG_PASIEN, BATAS_NORM_CARI, queryBedRanap, queryLegAktif, queryLegEpisode, queryLegPasien, queryLegRentang, queryNormCari } from "./form-rm.dal";
import { jejakBed } from "@/features/form-rm/bed";
import { tafsirCari } from "@/features/form-rm/cari";
import { halamanDari, kelompokkanEpisode, legDariBaris, petaJenisEpisode } from "./form-rm.episode";
import type {
  DaftarPasienForm,
  EpisodeSasaran,
  FormRmListResult,
  FormRmPatient,
  PasienSasaran,
  StatusFormPasien,
} from "./form-rm.types";
import { isianAktifPerNopen } from "./isian.cari";
import { isianAktifPerEpisode, ringkasRantai } from "./rantai.service";

/**
 * DAFTAR PASIEN FORM RM (PRD §6.1–6.2) — pemilih pasien per form dan daftar per
 * pasien. SIMGOS hanya dibaca (query berparameter, terindeks, dibatasi waktu);
 * status isian dari reporthub dengan satu query batch per daftar.
 */

const UKURAN_PEMILIH = 20;
const UKURAN_DAFTAR = 12;

export type PasienFormArgs = {
  q?: string;
  ruanganId?: string;
  status?: StatusFormPasien;
  /** Hanya episode yang leg sasaran terbarunya berjenis ini (filter layanan). */
  jenis?: JenisKunjungan;
  halaman: number;
};

/**
 * Pemilih pasien satu form. Tanpa kata kunci: pasien aktif sesuai sasaran form
 * (leg sasaran masih dilayani / masuk dalam jendela jam). Dengan kata kunci
 * (≥ 3 karakter): episode sasaran milik pasien yang cocok No.RM / NIK / NOPEN /
 * nama, terbaru dulu. Tiap baris membawa isian aktif form itu.
 *
 * Saringan bertingkat (satu query SIMGOS): `perLayanan` dihitung sebelum
 * filter layanan, `ringkas` (status isian) sesudah filter layanan dan sebelum
 * filter status — angka di setiap pilihan selalu sesuai hasil bila dipilih.
 */
export async function daftarPasienForm(def: DefinisiForm, a: PasienFormArgs): Promise<DaftarPasienForm> {
  const kunci = a.q ? tafsirCari(a.q) : null;
  const mode = a.q ? "cari" : "aktif";
  const ringkas: Record<StatusFormPasien, number> = { KOSONG: 0, DRAF: 0, FINAL: 0 };
  const perLayanan: Partial<Record<JenisKunjungan, number>> = {};
  if (!isSimgosConfigured() || (a.q && !kunci)) {
    return { ...halamanDari([], 1, UKURAN_PEMILIH), mode, ringkas, perLayanan, updatedAt: new Date().toISOString() };
  }

  const acuan = new Date();
  const sasaran = [saringLeg(def.sasaran)];
  const legs = kunci
    ? await queryLegPasien({ sasaran, norm: await queryNormCari(kunci) })
    : await queryLegAktif({ sasaran, jendelaJam: def.sasaran.jendelaJam, ruanganId: a.ruanganId });
  const episode = kelompokkanEpisode(legs, acuan);
  for (const e of episode) perLayanan[e.jenis] = (perLayanan[e.jenis] ?? 0) + 1;
  const sesuaiLayanan = a.jenis ? episode.filter((e) => e.jenis === a.jenis) : episode;

  // Form berlanjut: episode rawat inap memakai isian episode IGD asalnya (PRD Berlanjut §5.2).
  const nopens = sesuaiLayanan.map((e) => e.nopen);
  const rantai = def.berlanjut ? await ringkasRantai(sesuaiLayanan.filter((e) => e.jenis === 3).map((e) => e.nopen)) : null;
  const isian = rantai ? await isianAktifPerEpisode(nopens, [def.kode], rantai) : await isianAktifPerNopen(nopens, [def.kode]);
  const semua: Omit<PasienSasaran, "bed">[] = sesuaiLayanan.map((e) => ({
    ...e,
    isian: isian.get(e.nopen)?.[def.kode] ?? null,
    rantai: rantai?.get(e.nopen) ?? null,
  }));
  for (const p of semua) ringkas[statusPasien(p.isian)]++;
  const tersaring = a.status ? semua.filter((p) => statusPasien(p.isian) === a.status) : semua;

  // Bed hanya untuk baris yang tampil, dari seluruh leg rawat inapnya (bukan hanya leg dalam jendela daftar).
  const { data, meta } = halamanDari(tersaring, a.halaman, UKURAN_PEMILIH);
  const bed = jejakBed(await queryBedRanap(data.filter((p) => p.jenis === 3).map((p) => p.nopen)));
  return {
    data: data.map((p) => ({ ...p, bed: bed.get(p.nopen) ?? [] })),
    meta,
    mode,
    ringkas,
    perLayanan,
    updatedAt: acuan.toISOString(),
  };
}

/** Gabungan jenis kunjungan sasaran form yang boleh dilihat (urut 1, 2, 3). */
export const jenisSasaran = (forms: readonly DefinisiForm[]): JenisKunjungan[] =>
  [...new Set(forms.flatMap((d) => d.sasaran.jenis))].sort((x, y) => x - y);

export type FormRmListArgs = {
  from: string;
  toExclusive: string;
  ruanganId?: string;
  jenis?: JenisKunjungan;
  kelengkapan?: "belum" | "lengkap";
  search?: string;
  /** Cari ke semua tanggal (tanpa from/to); hanya berlaku bila kata kuncinya layak dicari. */
  semuaTanggal?: boolean;
  page: number;
};

/**
 * Daftar per pasien: episode dengan leg sasaran (form yang boleh dilihat,
 * termasuk batas ruangannya) yang masuk dalam rentang, beserta kelengkapan
 * form wajibnya. Jenis kunjungan episode diambil dari SEMUA lognya (bukan hanya
 * yang di rentang) agar form wajib tepat.
 *
 * Kata kunci dicari di rentang tanggal dulu (nama, No.RM, NOPEN, ruang). Bila
 * tak ada yang cocok, atau `semuaTanggal`, dicari ke semua tanggal lewat No.RM /
 * NIK / NOPEN / nama; saringan layanan & ruangan tetap berlaku.
 */
export async function getFormRmList(a: FormRmListArgs, hak: HakForm): Promise<FormRmListResult> {
  const forms = formBoleh(hak);
  const sasaran = forms
    .map((d) => saringLeg(d.sasaran))
    .map((s) => (a.jenis ? { ...s, jenis: s.jenis.filter((j) => j === a.jenis) } : s))
    .filter((s) => s.jenis.length > 0);
  const kosong: FormRmListResult = {
    ...halamanDari([], 1, UKURAN_DAFTAR),
    lengkapCount: 0,
    belumLengkapCount: 0,
    total: 0,
    semuaTanggal: false,
    terpotong: false,
    updatedAt: new Date().toISOString(),
  };
  if (!isSimgosConfigured() || sasaran.length === 0) return kosong;

  const kunci = a.search ? tafsirCari(a.search) : null;
  let semuaTanggal = !!a.semuaTanggal && kunci !== null;
  let terpotong = false;
  let cocok: EpisodeSasaran[] = [];
  if (!semuaTanggal) {
    const episode = kelompokkanEpisode(
      await queryLegRentang({ sasaran, from: a.from, toExclusive: a.toExclusive, ruanganId: a.ruanganId }),
      new Date(),
    );
    const q = a.search?.trim().toLowerCase();
    cocok = q ? episode.filter((e) => `${e.nama} ${e.norm} ${e.nopen} ${e.ruang}`.toLowerCase().includes(q)) : episode;
  }
  if (kunci && cocok.length === 0) {
    const norm = await queryNormCari(kunci);
    const legs = await queryLegPasien({ sasaran, norm, ruanganId: a.ruanganId });
    cocok = kelompokkanEpisode(legs, new Date());
    semuaTanggal = true;
    terpotong = norm.length >= BATAS_NORM_CARI || legs.length >= BATAS_LEG_PASIEN;
  }

  const nopens = cocok.map((e) => e.nopen);
  const [jenisRows, isianMap] = await Promise.all([
    queryLegEpisode(nopens),
    isianAktifPerNopen(nopens, forms.map((d) => d.kode)),
  ]);
  const jenisEpisode = petaJenisEpisode(jenisRows);
  const data: FormRmPatient[] = cocok.map((e) => ({
    ...e,
    kelengkapan: kelengkapanDari(isianMap.get(e.nopen) ?? {}, forms, jenisEpisode.get(e.nopen) ?? new Set([e.jenis])),
  }));

  // Hitungan sebelum saring kelengkapan: angka di tiap pilihan = hasil bila dipilih.
  const lengkap = data.filter((p) => p.kelengkapan.lengkap);
  const belum = data.filter((p) => p.kelengkapan.total > 0 && !p.kelengkapan.lengkap);
  const tersaring = a.kelengkapan === "lengkap" ? lengkap : a.kelengkapan === "belum" ? belum : data;
  return {
    ...halamanDari(tersaring, a.page, UKURAN_DAFTAR),
    total: data.length,
    lengkapCount: lengkap.length,
    belumLengkapCount: belum.length,
    semuaTanggal,
    terpotong,
    updatedAt: new Date().toISOString(),
  };
}

/** Leg aktif satu episode (jenis & ruangan): profil pasien, kecocokan sasaran saat buat & tautkan. */
export async function legEpisode(nopen: string): Promise<LegEpisode[]> {
  if (!isSimgosConfigured()) return [];
  return legDariBaris(await queryLegEpisode([nopen]));
}
