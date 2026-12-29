import { JENIS_KUNJUNGAN, KELOMPOK_LABEL } from "@/server/modules/audit-rme/kunjungan.constants";
import type { LokasiJenis } from "@/server/modules/audit-rme/petugas.penugasan";
import type { LokasiSel } from "./RuanganRail";

/**
 * Pilihan "Lokasi input" pada Kepatuhan Petugas: tiga layanan utama sebagai
 * tombol, sisanya (ruang satu per satu, penunjang) di dropdown. Bebas React
 * agar bisa diuji.
 */

/** Nilai pilihan: `semua` · `k:KLINIS` · `j:<jenis>` · `r:<jenis?>:<prefiks ruangan>`. */
export function kodeLokasi(s: LokasiSel): string {
  if (s.ruangan) return `r:${s.jenis ?? ""}:${s.ruangan}`;
  if (s.jenis != null) return `j:${s.jenis}`;
  if (s.kelompok) return `k:${s.kelompok}`;
  return SEMUA;
}

export function bacaLokasi(v: string): LokasiSel {
  const [t, a, b] = v.split(":");
  if (t === "r" && b) return { jenis: a ? Number(a) : undefined, ruangan: b };
  if (t === "j" && a) return { jenis: Number(a) };
  if (t === "k") return { kelompok: "KLINIS" };
  return {};
}

export const SEMUA = "semua";

/** Layanan yang selalu tampil sebagai tombol (urutan tampil). */
export const JENIS_UTAMA = [3, 2, 1] as const;
const TOMBOL: readonly string[] = [SEMUA, ...JENIS_UTAMA.map((j) => `j:${j}`)];
/** Lokasi ini dipilih lewat tombol, bukan dropdown. */
export const lewatTombol = (kode: string) => TOMBOL.includes(kode);

export type OpsiLokasi = { value: string; label: string; petugas?: number };
export type GrupLokasi = { label: string; opsi: OpsiLokasi[] };

/** Isi dropdown: semua lokasi yang tidak punya tombol sendiri. */
export function opsiLokasiLain(pohon: readonly LokasiJenis[]): GrupLokasi[] {
  const grup: GrupLokasi[] = [
    { label: "Gabungan", opsi: [{ value: "k:KLINIS", label: `${KELOMPOK_LABEL.KLINIS} (RI · IGD · RJ)` }] },
  ];
  for (const j of pohon) {
    const opsi: OpsiLokasi[] = [];
    const banyakRuang = j.grup.reduce((n, g) => n + g.ruang.length, 0) > 1;
    if (j.jenis != null && banyakRuang && !lewatTombol(`j:${j.jenis}`)) {
      opsi.push({ value: `j:${j.jenis}`, label: `Semua ${j.label}`, petugas: j.petugas });
    }
    for (const g of j.grup) {
      // Satu kelompok berisi semua ruang jenisnya = sama dengan "Semua <jenis>" → tidak diulang.
      if (j.jenis != null && j.grup.length > 1 && g.ruang.length > 1) {
        opsi.push({ value: `r:${j.jenis}:${g.id}`, label: `${g.nama} (semua)`, petugas: g.petugas });
      }
      for (const r of g.ruang) opsi.push({ value: `r:${j.jenis ?? ""}:${r.id}`, label: r.nama, petugas: r.petugas });
    }
    if (opsi.length) grup.push({ label: j.label, opsi });
  }
  return grup;
}

/** Nama lokasi untuk kalimat, mis. "Gawat Darurat" atau "IGD · IRDA". */
export function namaLokasi(kode: string, grup: readonly GrupLokasi[]): string {
  const s = bacaLokasi(kode);
  if (!s.ruangan) {
    if (s.jenis != null) return JENIS_KUNJUNGAN[s.jenis]?.label ?? "lokasi ini";
    return s.kelompok ? KELOMPOK_LABEL[s.kelompok] : "semua lokasi";
  }
  const nama = grup.flatMap((g) => g.opsi).find((o) => o.value === kode)?.label;
  if (!nama) return "ruangan ini";
  const jenis = s.jenis != null ? JENIS_KUNJUNGAN[s.jenis]?.short : null;
  return jenis ? `${jenis} · ${nama}` : nama;
}
