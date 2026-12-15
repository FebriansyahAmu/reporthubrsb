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

export const BATAS_BERKAS = {
  /** Satu berkas; proxy memotong body di 12 MB (next.config). */
  ukuran: 10 * 1024 * 1024,
  miniatur: 200 * 1024,
  sisiMiniatur: 320,
  perEpisode: 50,
  keterangan: 200,
  alasanMin: 5,
  alasanMaks: 500,
} as const;

export const TERIMA_BERKAS = "application/pdf,image/jpeg,image/png,image/webp,.pdf,.jpg,.jpeg,.png,.webp";
export const ALASAN_HAPUS_BERKAS = ["Salah pasien", "Salah berkas", "Gambar tidak terbaca"] as const;

/** Jenis "Dokumen lain" tak menjelaskan apa-apa tanpa keterangan. */
const PESAN_KETERANGAN = "Tulis keterangan untuk dokumen lain";

/** Satu-satunya aturan isian unggahan (klien menampilkan pesannya per kolom). `hariIni` = WITA. */
export const metaBerkasSchema = (hariIni: string) =>
  z
    .object({
      jenis: z.enum(DAFTAR_JENIS_BERKAS as [JenisBerkas, ...JenisBerkas[]], "Pilih jenis berkas"),
      tanggal: z
        .string()
        .refine(tanggalSah, "Tanggal tidak valid")
        .refine((t) => t <= hariIni, "Tanggal tidak boleh setelah hari ini")
        .refine((t) => t >= "1950-01-01", "Tanggal tidak valid"),
      keterangan: z
        .string()
        .transform((s) => s.replace(/[\u0000-\u001f\u007f]+/g, " ").trim())
        .pipe(z.string().max(BATAS_BERKAS.keterangan, `Paling panjang ${BATAS_BERKAS.keterangan} karakter`)),
    })
    .refine((v) => v.jenis !== "LAIN" || v.keterangan.length > 0, { path: ["keterangan"], message: PESAN_KETERANGAN });

export type MetaBerkas = z.output<ReturnType<typeof metaBerkasSchema>>;
export type GalatMeta = Partial<Record<keyof MetaBerkas, string>>;

export function galatMeta(meta: { jenis: string; tanggal: string; keterangan: string }, hariIni: string): GalatMeta {
  const r = metaBerkasSchema(hariIni).safeParse(meta);
  if (r.success) return {};
  const fe = z.flattenError(r.error).fieldErrors;
  return { jenis: fe.jenis?.[0], tanggal: fe.tanggal?.[0], keterangan: fe.keterangan?.[0] };
}

export type BerkasPenunjang = {
  id: string;
  /** Episode pemilik; bisa episode IGD asal / rawat inap lanjutannya. */
  nopen: string;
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

export const urlBerkas = (id: string, mode?: "miniatur" | "unduh"): string =>
  `/api/form-rm/berkas/${id}${mode ? `?mode=${mode}` : ""}`;

/** Pemeriksaan terbaru dulu; di hari yang sama, yang terakhir diunggah dulu. */
export const urutkanBerkas = (daftar: readonly BerkasPenunjang[]): BerkasPenunjang[] =>
  [...daftar].sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.diunggahAt.localeCompare(a.diunggahAt));
