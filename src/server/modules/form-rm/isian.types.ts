/**
 * Tipe DTO isian Form RM v2. Type-only → aman diimpor client & server.
 */
import type { AsalIsian } from "@/features/form-rm/asal";
import type { KategoriForm, KodeForm } from "@/features/form-rm/registry";
import type { AksiIsian, StatusIsian } from "@/features/form-rm/isian.status";
import type { HakForm } from "@/features/form-rm/hak";
import type { IdentitasSementara } from "@/features/form-rm/sementara";
import type { EpisodeSasaran } from "./form-rm.types";

export type IsianForm = {
  id: string;
  kode: KodeForm;
  versi: number;
  judul: string;
  kategori: KategoriForm;
  /** "" selama isian belum tertaut ke pendaftaran (lihat `tertaut`). */
  nopen: string;
  /** false = dibuat sebelum pasien terdaftar dan belum ditautkan ke NOPEN. */
  tertaut: boolean;
  /** Ada bila isian dibuat sebelum pasien terdaftar (tetap ada setelah ditautkan). */
  sementara: IdentitasSementara | null;
  urutan: number;
  norm: string;
  namaPasien: string;
  ruang: string | null;
  status: StatusIsian;
  /** Wajib dikirim balik saat menyimpan / transisi (konkurensi optimistis). */
  rev: number;
  /** Isi form; TTD berupa "" atau referensi "ttd:<id>". */
  data: unknown;
  /** Asal kolom yang terisi dari SIMRS (sumber + nilai SIMRS saat diisi). */
  asal: AsalIsian;
  dibuatOlehId: string | null;
  diubahOlehId: string | null;
  difinalkanOlehId: string | null;
  difinalkanAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** Hasil tulis-balik ke SIMRS pada simpan ini (RM.04 Triase); tak ada = tak berlaku. */
  sinkronSimrs?: SinkronSimrs | null;
};

/**
 * Hasil tulis-balik isian ke SIMRS (RM.04 → `medicalrecord.triage`).
 * terkirim = kunci yang berbeda diperbarui · sama = SIMRS sudah setara ·
 * tidak-ada = pendaftaran belum punya triase di SIMRS (tak dibuat baru) ·
 * gagal = dicoba lagi pada simpan berikutnya · nonaktif = dimatikan IT.
 */
export type SinkronSimrs = {
  /**
   * terkirim/sama/tidak-ada/gagal/nonaktif = simpan biasa; saat FINALKAN juga
   * dibuat (baris triase baru), tanpa-pengguna (akun tak terhubung ke pengguna
   * SIMGOS), tanpa-kunjungan (pendaftaran tanpa kunjungan IGD aktif).
   */
  status: "terkirim" | "sama" | "tidak-ada" | "gagal" | "nonaktif" | "dibuat" | "tanpa-pengguna" | "tanpa-kunjungan";
  /** Jumlah kunci SIMRS yang diperbarui / diisi pada simpan ini. */
  jumlah: number;
  /** ISO waktu server. */
  waktu: string;
};

/**
 * Ringkasan isian aktif satu form untuk daftar / profil pasien. `jumlah` =
 * banyaknya isian aktif form itu untuk pasien (> 1 hanya pada form berulang).
 */
export type RingkasIsian = {
  id: string;
  status: StatusIsian;
  rev: number;
  updatedAt: string;
  jumlah: number;
  /** Isian bersama milik episode lain dalam rantai IGD → RI (NOPEN episode akar). */
  dariNopen?: string;
  /** Episode ini punya isian sendiri DAN episode akarnya juga (data lama) — perlu dibereskan pengelola RM. */
  ganda?: { id: string; nopen: string };
};

/** Satu isian form berulang di profil pasien (mis. RM.22 per tindakan). */
export type IsianBerulang = RingkasIsian & {
  urutan: number;
  judul: string;
  lencana: { label: string; nada: "success" | "danger" | "warning" | "neutral" } | null;
};

export type RevisiIsian = {
  rev: number;
  aksi: AksiIsian;
  status: StatusIsian;
  alasan: string | null;
  olehNama: string | null;
  waktu: string;
};

export type RiwayatIsian = {
  revisi: RevisiIsian[];
  /** Hasil pemeriksaan segel HMAC berantai + kecocokan isian dengan revisi terakhir. */
  integritas: { utuh: boolean; masalah: string[] };
};

/** Satu entri log perubahan kolom isian berlanjut (PRD Berlanjut IGD → RI §5.6, §8.4). */
export type EntriLogIsian = {
  urut: number;
  /** Rentang rev yang dicakup (entri bisa menggabung beberapa simpan, K7). */
  revAwal: number;
  revAkhir: number;
  /** SIMPAN | TIMPA | MUAT_SIMRS | BEKU_TERTAUT */
  aksi: string;
  olehNama: string | null;
  /** IGD | RI | RJ | "" (tak diketahui) */
  unit: string;
  ruang: string | null;
  konteksNopen: string;
  /** p = path, s = sebelum, j = sesudah, t = ditimpa eksplisit. TTD berupa referensi `ttd:<id>`. */
  perubahan: { p: string; s: unknown; j: unknown; t?: true }[];
  dibuatAt: string;
  diperbaruiAt: string;
};

export type LogIsian = {
  entri: EntriLogIsian[];
  /** Pemeriksaan segel HMAC berantai log. */
  integritas: { utuh: boolean; masalah: string[] };
};

/** Satu kolom bentrok (409 simpan gabung): nilai yang kini tersimpan + siapa terakhir mengubahnya. */
export type KonflikKolom = {
  p: string;
  mereka: unknown;
  oleh: string | null;
  unit: string | null;
  ruang: string | null;
  waktu: string | null;
};

/** Rincian 409 simpan gabung: isi terkini (untuk rebase) + kolom bentrok. */
export type RincianKonflik = { rev: number; isian: IsianForm; konflik: KonflikKolom[] };

/** Ketersediaan nilai SIMRS sebuah kolom saat dibandingkan. */
export type StatusKolomSimrs = "ada" | "kosong" | "gagal";

/** Satu kolom pada perbandingan "Muat ulang dari SIMRS". */
export type KolomBanding = {
  path: string;
  label: string;
  /** Nilai tersimpan di isian. */
  sekarang: unknown;
  /** Nilai SIMRS terkini; null bila tidak tersedia (lihat `status`). */
  simrs: unknown;
  sama: boolean;
  status: StatusKolomSimrs;
  /** NOPEN episode IGD asal bila nilai SIMRS diambil dari sana. */
  episodeIgd: string | null;
};

export type BandingSimrs = {
  rev: number;
  bagian: { id: string; judul: string; kolom: KolomBanding[] }[];
};

/** Izin pengguna atas halaman isian (dihitung server per kategori form, dipakai UI untuk tombol). */
export type IzinIsian = {
  /** Simpan draf, finalkan, batalkan draf (update pada kategori form). */
  ubah: boolean;
  /** Buka koreksi / batalkan isian FINAL (`form-rm.kelola` update). */
  kelola: boolean;
  /** Buat isian baru setelah dibatalkan (create pada kategori form). */
  buat: boolean;
  /** Cetak (print pada kategori form). */
  cetak: boolean;
};

/** Isian belum tertaut pada daftar pemilih pasien. */
export type IsianBelumTertaut = {
  id: string;
  /** Versi isi saat daftar dimuat (dikirim saat menghapus: usang → 409). */
  rev: number;
  sebutan: string;
  jenisKelamin: IdentitasSementara["jenisKelamin"];
  perkiraanUmur: string;
  ciri: string;
  dibuatAt: string;
  diubahAt: string;
  /** Dibuat oleh pengguna yang sedang membuka daftar. */
  milikSaya: boolean;
};

/** Calon pendaftaran untuk ditautkan + isian aktif form itu (bila ada → tak bisa dipilih). */
export type KandidatTautan = EpisodeSasaran & {
  /** id isian aktif form ini pada pendaftaran tsb. */
  isianLain: string | null;
  /** Selisih menit masuk pendaftaran terhadap waktu acuan triase (mutlak). */
  selisihMenit: number;
};

export type DaftarKandidatTautan = {
  /** `saran` = pendaftaran di sekitar waktu acuan; `cari` = hasil pencarian. */
  mode: "saran" | "cari";
  /** Waktu acuan (jam dinding "YYYY-MM-DDTHH:mm:ss"): kedatangan/triase, atau waktu isian dibuat. */
  acuan: string;
  data: KandidatTautan[];
};

/** Pelaku aksi (dari sesi) + IP untuk audit. */
export type Aktor = { id: string; nama: string; ip: string | null };

/** Pelaku + hak per kategori form — wajib untuk setiap baca/tulis isian berdasarkan ID. */
export type AktorForm = Aktor & { hak: HakForm };
