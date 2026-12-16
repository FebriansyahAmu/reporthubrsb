import { z } from "zod";
import { tanggalSah } from "@/features/form-rm/riwayat";

/**
 * BERKAS PENUNJANG episode (lembar EKG, hasil rontgen, lab, …) — aturan murni,
 * dipakai klien & server. Isi berkas tetap diperiksa server dari byte-nya.
 */

export const JENIS_BERKAS = {
  EKG: "EKG",
  RONTGEN: "Rontgen",
  USG: "USG",
  CT_MRI: "CT scan / MRI",
  LAB: "Hasil laboratorium",
  RUJUKAN: "Surat rujukan",
  LAIN: "Dokumen lain",
} as const;

export type JenisBerkas = keyof typeof JENIS_BERKAS;
export const DAFTAR_JENIS_BERKAS = Object.keys(JENIS_BERKAS) as JenisBerkas[];
export const labelJenis = (jenis: string): string => JENIS_BERKAS[jenis as JenisBerkas] ?? JENIS_BERKAS.LAIN;

/** Judul yang sering dipakai → jenis yang pasti untuknya ("" = petugas memilih sendiri). Selain ini diketik. */
export const JUDUL_BERKAS: Readonly<Record<string, JenisBerkas | "">> = {
  "Lembar EKG": "EKG",
  "Hasil Lab di luar RS": "LAB",
  // Bisa rontgen, USG, atau CT/MRI.
  "Hasil Radiologi": "",
};

/** Jenis ikut judul, kecuali petugas sudah memilih jenis lain. */
export function jenisDariJudul(judulLama: string, jenis: string, judulBaru: string): string {
  const ikutJudul = jenis === "" || jenis === JUDUL_BERKAS[judulLama];
  return ikutJudul ? (JUDUL_BERKAS[judulBaru] ?? "") : jenis;
}

export const BATAS_BERKAS = {
  /** Satu berkas; proxy memotong body di 12 MB (next.config). */
  ukuran: 10 * 1024 * 1024,
  miniatur: 200 * 1024,
  sisiMiniatur: 320,
  perEpisode: 50,
  judul: 100,
  keterangan: 200,
  alasanMin: 5,
  alasanMaks: 500,
} as const;

export const TERIMA_BERKAS = "application/pdf,image/jpeg,image/png,image/webp,.pdf,.jpg,.jpeg,.png,.webp";
export const ALASAN_HAPUS_BERKAS = ["Salah pasien", "Salah berkas", "Gambar tidak terbaca"] as const;

const rapikan = (s: string) => s.replace(/[\u0000-\u001f\u007f]+/g, " ").trim();

/** Satu-satunya aturan isian unggahan (klien menampilkan pesannya per kolom). `hariIni` = WITA. */
export const metaBerkasSchema = (hariIni: string) =>
  z.object({
    judul: z
      .string()
      .transform(rapikan)
      .pipe(z.string().min(1, "Isi judul dokumen").max(BATAS_BERKAS.judul, `Paling panjang ${BATAS_BERKAS.judul} karakter`)),
    jenis: z.enum(DAFTAR_JENIS_BERKAS as [JenisBerkas, ...JenisBerkas[]], "Pilih jenis berkas"),
    tanggal: z
      .string()
      .refine(tanggalSah, "Tanggal tidak valid")
      .refine((t) => t <= hariIni, "Tanggal tidak boleh setelah hari ini")
      .refine((t) => t >= "1950-01-01", "Tanggal tidak valid"),
    keterangan: z
      .string()
      .transform(rapikan)
      .pipe(z.string().max(BATAS_BERKAS.keterangan, `Paling panjang ${BATAS_BERKAS.keterangan} karakter`)),
  });

export type MetaBerkas = z.output<ReturnType<typeof metaBerkasSchema>>;
export type GalatMeta = Partial<Record<keyof MetaBerkas, string>>;

export function galatMeta(meta: Record<keyof MetaBerkas, string>, hariIni: string): GalatMeta {
  const r = metaBerkasSchema(hariIni).safeParse(meta);
  if (r.success) return {};
  const fe = z.flattenError(r.error).fieldErrors;
  return { judul: fe.judul?.[0], jenis: fe.jenis?.[0], tanggal: fe.tanggal?.[0], keterangan: fe.keterangan?.[0] };
}

export type BerkasPenunjang = {
  id: string;
  /** Episode pemilik; bisa episode IGD asal / rawat inap lanjutannya. */
  nopen: string;
  /** "" untuk berkas yang diunggah sebelum ada kolom judul. */
  judul: string;
  jenis: string;
  /** "YYYY-MM-DD". */
  tanggal: string;
  keterangan: string;
  nama: string;
  gambar: boolean;
  miniatur: boolean;
  halaman: number;
  ukuran: number;
  olehNama: string | null;
  diunggahAt: string;
  bolehHapus: boolean;
};

export const namaBerkas = (b: Pick<BerkasPenunjang, "judul" | "jenis">): string => b.judul || labelJenis(b.jenis);

export const urlBerkas = (id: string, mode?: "miniatur" | "unduh"): string =>
  `/api/form-rm/berkas/${id}${mode ? `?mode=${mode}` : ""}`;

/** Pemeriksaan terbaru dulu; di hari yang sama, yang terakhir diunggah dulu. */
export const urutkanBerkas = (daftar: readonly BerkasPenunjang[]): BerkasPenunjang[] =>
  [...daftar].sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.diunggahAt.localeCompare(a.diunggahAt));
