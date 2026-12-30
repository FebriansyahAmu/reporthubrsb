/** Aturan kebutuhan pelatihan — fungsi murni, dipakai layar dan server. Angkanya dihitung, tidak disimpan. */
import type { Profesi } from "./komkep.constants";
import { DAFTAR_PRIORITAS, type Prioritas, type StatusPeserta, type Untuk } from "./komkep.pelatihan.constants";

export const sesuaiProfesi = (untuk: Untuk, profesi: Profesi): boolean => untuk === "KEDUANYA" || untuk === profesi;

/** Tahun yang bisa dipilih, dari yang terbaru: rencana ke depan sampai pelatihan lama yang baru dicatat. */
export const pilihanTahun = (tahunIni: number): number[] => Array.from({ length: 13 }, (_, i) => tahunIni + 2 - i);

export type DataPeserta = { status: StatusPeserta; tahun: number; /** Status kerjanya "Bertugas". */ bertugas: boolean };

/** Belum atau Dijadwalkan: masih menjadi kebutuhan. */
export const belumDilatih = (status: StatusPeserta): boolean => status === "BELUM" || status === "DIJADWALKAN";

/** Tahun jadwalnya sudah lewat, tetapi hasilnya belum dicatat. */
export const perluDiperbarui = (p: Pick<DataPeserta, "status" | "tahun">, tahunIni: number): boolean => p.status === "DIJADWALKAN" && p.tahun < tahunIni;

/** Yang diganti bila statusnya diganti: pelatihan yang sudah selesai tidak mungkin bertahun depan. */
export const gantiStatus = (tahun: number, status: StatusPeserta, tahunIni: number): { status: StatusPeserta; tahun?: number } =>
  status === "SUDAH" && tahun > tahunIni ? { status, tahun: tahunIni } : { status };

export type HitunganPeserta = Record<StatusPeserta, number> & {
  /** Belum + Dijadwalkan. */
  kurang: number;
  /** Pembagi kemajuannya: semua, kecuali yang tidak bersedia. */
  sasaran: number;
  lewatJadwal: number;
};

/** Yang tidak sedang bertugas (pindah, pensiun, cuti panjang, …) tidak ikut angka mana pun; catatannya tetap ada. */
export function hitungPeserta(peserta: readonly DataPeserta[], tahunIni: number): HitunganPeserta {
  const h: HitunganPeserta = { BELUM: 0, DIJADWALKAN: 0, SUDAH: 0, TIDAK_BERSEDIA: 0, kurang: 0, sasaran: 0, lewatJadwal: 0 };
  for (const p of peserta) {
    if (!p.bertugas) continue;
    h[p.status] += 1;
    if (belumDilatih(p.status)) h.kurang += 1;
    if (p.status !== "TIDAK_BERSEDIA") h.sasaran += 1;
    if (perluDiperbarui(p, tahunIni)) h.lewatJadwal += 1;
  }
  return h;
}

export const selesaiSemua = (h: HitunganPeserta): boolean => h.sasaran > 0 && h.kurang === 0;

/** Merah di atas; yang belum dinilai paling bawah. */
export const urutanPrioritas = (p: Prioritas | null): number => (p === null ? DAFTAR_PRIORITAS.length : DAFTAR_PRIORITAS.indexOf(p));

/** Di dalam satu prioritas: kekurangan terbanyak dulu, lalu yang belum ada orangnya, dan yang selesai semua di bawah. */
export function bandingkanPelatihan(
  a: { nama: string; hitungan: HitunganPeserta },
  b: { nama: string; hitungan: HitunganPeserta },
): number {
  const kurang = b.hitungan.kurang - a.hitungan.kurang;
  return kurang || Number(selesaiSemua(a.hitungan)) - Number(selesaiSemua(b.hitungan)) || a.nama.localeCompare(b.nama, "id");
}

const rapi = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** Terlalu umum untuk menjadi tanda bahwa dua pelatihan itu sama. */
const KATA_UMUM = new Set(["pelatihan", "perawat", "perawatan", "keperawatan", "bidan", "kebidanan", "asuhan", "dasar", "bagi", "untuk", "dan", "lanjut", "pelayanan"]);

/** Dua nama yang di database dianggap sama: hanya beda huruf besar atau spasi. */
export const namaSama = (a: string, b: string): boolean => a.toLowerCase().replace(/\s+/g, " ").trim() === b.toLowerCase().replace(/\s+/g, " ").trim();

/** "Hemodialisa" atau "Dialisis bagi perawat" → "Hemodialisis": lima huruf pertama salah satu katanya ada di sana. */
export function namaMirip(ketikan: string, daftar: readonly string[]): string[] {
  const kata = rapi(ketikan)
    .split(" ")
    .filter((k) => k.length >= 3 && !KATA_UMUM.has(k))
    .map((k) => k.slice(0, 5));
  return daftar.filter((nama) => kata.some((k) => rapi(nama).includes(k))).slice(0, 3);
}
