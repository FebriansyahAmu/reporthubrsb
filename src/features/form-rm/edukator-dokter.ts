import type { ComboboxGroup } from "@/components/ui/Combobox";

/**
 * Pilihan edukator kategori **Dokter** (RM.21): dokter aktif yang juga pengguna
 * SIMGOS aktif. Yang disimpan di isian tetap NAMA (kolom `edukatorNama`), sebab
 * nama itulah yang dicetak dan menjadi isi kode QR pengganti tanda tangan.
 */
export type DokterEdukator = {
  id: number;
  /** Nama lengkap bergelar, mis. "dr. Nama, Sp.PD". */
  nama: string;
  /** Dokter ini = akun pengguna yang sedang login. */
  saya: boolean;
};

export type DaftarDokterEdukator = { dokter: DokterEdukator[] };

/** Kategori RM.21 yang edukatornya dipilih dari daftar dokter. */
export const KATEGORI_DOKTER = "Dokter";

const kunci = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
const urutNama = new Intl.Collator("id", { sensitivity: "base", numeric: true });

/**
 * Baris mentah → daftar siap pakai: nama kosong dibuang, nama kembar (beda ID
 * dokter, orang yang sama) digabung — "saya" menang — lalu diurutkan menurut
 * nama tanpa gelar agar awalan "dr." tak mengelompokkan semuanya.
 */
export function rapikanDaftarDokter(
  rows: readonly { id: number; nama: string | null; namaPokok: string | null; saya: boolean }[],
): DokterEdukator[] {
  const peta = new Map<string, { d: DokterEdukator; pokok: string }>();
  for (const r of rows) {
    const nama = (r.nama ?? "").trim().replace(/\s+/g, " ");
    if (!nama) continue;
    const k = kunci(nama);
    const ada = peta.get(k);
    if (ada) ada.d.saya ||= r.saya;
    else peta.set(k, { d: { id: r.id, nama, saya: r.saya }, pokok: (r.namaPokok ?? nama).trim() });
  }
  return [...peta.values()].sort((a, b) => urutNama.compare(a.pokok, b.pokok)).map((x) => x.d);
}

/**
 * Kelompok opsi combobox: "Akun Anda" (bila login sebagai dokter) lalu
 * "Dokter". Nilai tersimpan yang tak ada di daftar (isian lama / diketik saat
 * daftar gagal dimuat / dokter sudah nonaktif) tetap ditampilkan sebagai
 * kelompok tersendiri agar tak hilang diam-diam dari kolom.
 */
export function opsiDokter(daftar: readonly DokterEdukator[], nilai: string): ComboboxGroup[] {
  const ke = (d: DokterEdukator) => ({ value: d.nama, label: d.nama });
  const grup: ComboboxGroup[] = [];
  const v = nilai.trim();
  if (v && !daftar.some((d) => d.nama === v)) {
    grup.push({ label: "Tersimpan di isian", options: [{ value: nilai, label: v, hint: "di luar daftar" }] });
  }
  const saya = daftar.filter((d) => d.saya);
  if (saya.length) grup.push({ label: "Akun Anda", options: saya.map(ke) });
  grup.push({ label: saya.length || grup.length ? "Dokter" : "", options: daftar.filter((d) => !d.saya).map(ke) });
  return grup;
}

/** Nama dokter akun login (untuk saran satu-klik), atau "" bila bukan dokter. */
export const namaDokterSaya = (daftar: readonly DokterEdukator[]) => daftar.find((d) => d.saya)?.nama ?? "";
