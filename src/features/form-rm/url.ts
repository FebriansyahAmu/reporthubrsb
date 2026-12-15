import { definisiForm } from "./registry";

/**
 * Alamat halaman Form RM — murni, dipakai klien & server.
 *
 * Satu isian bisa dibuka dari tiga pintu. Alamatnya berada DI BAWAH pintu itu,
 * sehingga jejak halaman, tombol kembali, dan menu samping yang aktif semuanya
 * terbaca dari URL (tahan muat ulang & bisa dibagikan), bukan dari riwayat browser:
 *
 * - pasien:   /form-rm/pasien/<nopen>/isian/<id>  (bawaan; `/form-rm/isian/<id>` dialihkan ke sini)
 * - formulir: /form-rm/f/<kode>/isian/<id>
 * - riwayat:  /form-rm/riwayat/isian/<id>
 */
export type PintuIsian = "pasien" | "formulir" | "riwayat";

/** Pengganti NOPEN di alamat pasien untuk isian yang belum tertaut ke pendaftaran. */
export const BELUM_TERDAFTAR = "belum-terdaftar";

export const urlPasien = (nopen: string): string => `/form-rm/pasien/${encodeURIComponent(nopen)}`;
export const urlFormulir = (kode: string): string => `/form-rm/f/${encodeURIComponent(kode)}`;

/**
 * URL halaman isian dari satu pintu. `nopen` = episode tempat petugas membuka
 * isian ("" = belum tertaut). Form berlanjut IGD → rawat inap membutuhkannya
 * sebagai konteks; di pintu formulir dibawa lewat `?dari=` (divalidasi server).
 */
export function urlIsian(pintu: PintuIsian, i: { kode: string; id: string; nopen: string }): string {
  if (pintu === "pasien") return `${urlPasien(i.nopen || BELUM_TERDAFTAR)}/isian/${i.id}`;
  const dasar = pintu === "formulir" ? urlFormulir(i.kode) : "/form-rm/riwayat";
  const dari = i.nopen && definisiForm(i.kode)?.berlanjut ? `?dari=${encodeURIComponent(i.nopen)}` : "";
  return `${dasar}/isian/${i.id}${dari}`;
}

/** Pintu dari alamat halaman yang sedang dibuka (tombol yang membuka isian mewarisi pintunya). */
export function pintuDariPath(pathname: string): PintuIsian {
  if (pathname.startsWith("/form-rm/f/")) return "formulir";
  return pathname.startsWith("/form-rm/riwayat") ? "riwayat" : "pasien";
}
