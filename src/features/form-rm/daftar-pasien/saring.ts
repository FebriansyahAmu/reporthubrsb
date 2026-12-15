/**
 * Filter daftar Form RM per pasien — MURNI (dipakai halaman server & klien).
 *
 * Filter bertahan selama petugas bolak-balik daftar ↔ profil pasien: URL
 * (tombol Back) lalu cookie sesi (tautan "Kembali ke daftar", menu samping).
 * Kata kunci pencarian sengaja TIDAK disimpan: isinya nama / No. RM pasien.
 * Semua nilai divalidasi ulang; nilai rusak jatuh ke bawaan.
 */
import { jenisDariLayanan, layananDariJenis, layananDariParam } from "@/features/form-rm/layanan";
import type { JenisKunjungan } from "@/features/form-rm/registry";
import { selisihHari, tambahHari, tanggalSah } from "@/features/form-rm/riwayat";

export type Kelengkapan = "semua" | "belum" | "lengkap";
export type Tampilan = "kartu" | "tabel";

export type SaringPasien = {
  /** "YYYY-MM-DD", inklusif. */
  dari: string;
  sampai: string;
  jenis: JenisKunjungan | null;
  ruangan: string;
  kelengkapan: Kelengkapan;
  halaman: number;
};

export const PATH_DAFTAR = "/form-rm/pasien";
export const COOKIE_SARING = "rm_pasien_saring";
export const COOKIE_TAMPILAN = "rm_pasien_tampilan";
export const UMUR_SARING_DETIK = 12 * 3600;
export const UMUR_TAMPILAN_DETIK = 365 * 86_400;

const PARAM = ["dari", "sampai", "layanan", "ruangan", "kelengkapan", "hal"] as const;

/** "YYYY-MM-DD" → Date lokal tengah malam. */
export const keTanggal = (iso: string) => new Date(`${iso}T00:00:00`);

/** Bawaan: 7 hari terakhir s.d. hari ini, tanpa saringan lain. */
export const saringBawaan = (hariIni: string): SaringPasien => ({
  dari: tambahHari(hariIni, -6),
  sampai: hariIni,
  jenis: null,
  ruangan: "",
  kelengkapan: "semua",
  halaman: 1,
});

type Sumber = { get(k: string): string | null };

export const adaParam = (s: Sumber) => PARAM.some((k) => s.get(k) !== null);

export function uraiSaring(s: Sumber, hariIni: string): SaringPasien {
  const b = saringBawaan(hariIni);
  const tgl = (k: string) => {
    const v = s.get(k);
    return v && tanggalSah(v) ? v : null;
  };
  let sampai = tgl("sampai") ?? b.sampai;
  if (sampai > hariIni) sampai = hariIni;
  // Tanggal akhir lama tanpa tanggal awal → tetap rentang 7 hari.
  let dari = tgl("dari") ?? tambahHari(sampai, -6);
  if (dari > sampai) dari = sampai;
  const layanan = layananDariParam(s.get("layanan"));
  const ruangan = s.get("ruangan") ?? "";
  const kelengkapan = s.get("kelengkapan");
  const hal = Number(s.get("hal"));
  return {
    dari,
    sampai,
    jenis: layanan ? jenisDariLayanan(layanan) : null,
    ruangan: /^\d{1,10}$/.test(ruangan) ? ruangan : "",
    kelengkapan: kelengkapan === "belum" || kelengkapan === "lengkap" ? kelengkapan : "semua",
    halaman: Number.isInteger(hal) && hal >= 1 && hal <= 10_000 ? hal : 1,
  };
}

/** Query string URL/cookie; nilai bawaan tidak ditulis ("" = semua bawaan). */
export function keQuery(f: SaringPasien, hariIni: string): string {
  const b = saringBawaan(hariIni);
  const p = new URLSearchParams();
  if (f.dari !== b.dari || f.sampai !== b.sampai) {
    p.set("dari", f.dari);
    p.set("sampai", f.sampai);
  }
  const layanan = f.jenis && layananDariJenis(f.jenis);
  if (layanan) p.set("layanan", layanan.kunci);
  if (f.ruangan) p.set("ruangan", f.ruangan);
  if (f.kelengkapan !== "semua") p.set("kelengkapan", f.kelengkapan);
  if (f.halaman > 1) p.set("hal", String(f.halaman));
  return p.toString();
}

export const tampilanDari = (v: string | undefined): Tampilan => (v === "tabel" ? "tabel" : "kartu");

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** "9 – 15 Des 2026", "28 Nov – 4 Des 2026", "15 Des 2026". */
export function labelRentang(dari: string, sampai: string): string {
  const [t1, b1, h1] = dari.split("-").map(Number);
  const [t2, b2, h2] = sampai.split("-").map(Number);
  const akhir = `${h2} ${BULAN[b2 - 1]} ${t2}`;
  if (dari === sampai) return akhir;
  if (t1 !== t2) return `${h1} ${BULAN[b1 - 1]} ${t1} – ${akhir}`;
  return b1 === b2 ? `${h1} – ${akhir}` : `${h1} ${BULAN[b1 - 1]} – ${akhir}`;
}

/** Pintasan rentang tanggal; `hari` = panjang rentang, `mundur` = akhir rentang dari hari ini. */
export const PINTASAN = [
  { label: "Hari ini", hari: 1, mundur: 0 },
  { label: "Kemarin", hari: 1, mundur: 1 },
  { label: "7 hari", hari: 7, mundur: 0 },
  { label: "30 hari", hari: 30, mundur: 0 },
] as const;

export function rentangPintasan(p: (typeof PINTASAN)[number], hariIni: string): { dari: string; sampai: string } {
  const sampai = tambahHari(hariIni, -p.mundur);
  return { dari: tambahHari(sampai, 1 - p.hari), sampai };
}

export const pintasanCocok = (dari: string, sampai: string, hariIni: string) =>
  PINTASAN.find((p) => selisihHari(dari, sampai) === p.hari - 1 && sampai === tambahHari(hariIni, -p.mundur));

/** Pecah teks menjadi bagian cocok / tidak cocok dengan kata kunci (tanpa peduli huruf besar). */
export function potongSorot(teks: string, kunci: string): { s: string; cocok: boolean }[] {
  const k = kunci.trim().toLowerCase();
  const t = teks.toLowerCase();
  if (!k || t.length !== teks.length) return [{ s: teks, cocok: false }];
  const out: { s: string; cocok: boolean }[] = [];
  let mulai = 0;
  for (let i = t.indexOf(k); i >= 0; i = t.indexOf(k, mulai)) {
    if (i > mulai) out.push({ s: teks.slice(mulai, i), cocok: false });
    out.push({ s: teks.slice(i, i + k.length), cocok: true });
    mulai = i + k.length;
  }
  if (mulai < teks.length) out.push({ s: teks.slice(mulai), cocok: false });
  return out;
}
