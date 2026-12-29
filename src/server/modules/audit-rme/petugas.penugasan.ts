/**
 * Penugasan petugas per ruangan (Fase 2 · K3) — FUNGSI MURNI, tanpa I/O.
 *
 * Papan kepatuhan semula hanya memuat orang yang PUNYA input, sehingga petugas
 * yang ditugaskan di suatu ruangan tetapi belum pernah menginput justru tidak
 * terlihat. Sumber penugasannya `master.perawat_ruangan`, dengan jalur yang sama
 * dengan prosedur SIMGOS `master.getPenggunaRuangan`:
 * pengguna.NIP → perawat.NIP → perawat_ruangan.PERAWAT, `STATUS = 1`, ruangan aktif.
 */

import { JENIS_KUNJUNGAN, JENIS_KUNJUNGAN_ORDER } from "./kunjungan.constants";

/** Satu penugasan × satu akun (orang tanpa akun aktif: `akun` null). */
export type PenugasanRow = { perawat: string; ruangan: string; akun: string | null };

export type RuangMaster = {
  id: string;
  nama: string;
  jenis: number | null;
  grupId: string | null;
  grupNama: string | null;
  aktif: boolean;
};
type PetaRuang = ReadonlyMap<string, RuangMaster>;

/** Saringan lokasi — arti sama dengan `lokasiWhere` di DAL. */
export type FilterLokasi = { jenis?: number; jenisIn?: readonly number[]; ruangan?: string };

export function diLokasi(r: Pick<RuangMaster, "id" | "jenis">, f: FilterLokasi): boolean {
  if (f.jenis != null) {
    if (r.jenis !== f.jenis) return false;
  } else if (f.jenisIn?.length && (r.jenis == null || !f.jenisIn.includes(r.jenis))) return false;
  return !f.ruangan || r.id.startsWith(f.ruangan);
}

export const adaFilterLokasi = (f: FilterLokasi) => f.jenis != null || !!f.jenisIn?.length || !!f.ruangan;

/** Satu orang yang ditugaskan di lokasi, dengan nama ruang tugasnya di lokasi itu. */
export type OrangTugas = { perawat: string; ruang: string[]; akun: string[] };

export function petugasDitugaskan(rows: readonly PenugasanRow[], ruangan: PetaRuang, f: FilterLokasi): OrangTugas[] {
  const orang = new Map<string, OrangTugas>();
  for (const row of rows) {
    const r = ruangan.get(row.ruangan);
    if (!r?.aktif || !diLokasi(r, f)) continue;
    let o = orang.get(row.perawat);
    if (!o) orang.set(row.perawat, (o = { perawat: row.perawat, ruang: [], akun: [] }));
    if (!o.ruang.includes(r.nama)) o.ruang.push(r.nama);
    if (row.akun && !o.akun.includes(row.akun)) o.akun.push(row.akun);
  }
  for (const o of orang.values()) {
    o.ruang.sort((a, b) => a.localeCompare(b, "id"));
    o.akun.sort((a, b) => Number(a) - Number(b));
  }
  return [...orang.values()];
}

export type HasilPenugasan = {
  /** Akun → ruang tugasnya di lokasi ini. */
  ruangTugas: Map<string, string[]>;
  /** Akun orang yang ditugaskan tetapi tanpa satu pun input di lokasi ini (satu akun per orang). */
  tanpaInput: string[];
  /** Ditugaskan tetapi tidak punya akun aktif, jadi memang tidak bisa menginput. */
  tanpaAkun: number;
};

/**
 * Cocokkan yang ditugaskan dengan akun yang menginput. Orang berakun ganda (NIP
 * sama) tidak dihitung "tanpa input" selama salah satu akunnya menginput.
 */
export function cocokkanPenugasan(orang: readonly OrangTugas[], menginput: ReadonlySet<string>): HasilPenugasan {
  const ruangTugas = new Map<string, string[]>();
  const tanpaInput: string[] = [];
  let tanpaAkun = 0;
  for (const o of orang) {
    if (o.akun.length === 0) {
      tanpaAkun++;
      continue;
    }
    const dipakai = o.akun.filter((a) => menginput.has(a));
    if (dipakai.length === 0) tanpaInput.push(o.akun[0]);
    for (const a of dipakai.length ? dipakai : [o.akun[0]]) ruangTugas.set(a, o.ruang);
  }
  return { ruangTugas, tanpaInput, tanpaAkun };
}

/* ----------------------------------------------------------- pilihan lokasi */

/** `petugas` = jumlah orang yang ditugaskan (orang di beberapa ruang dihitung sekali per simpul). */
export type LokasiNode = { id: string; nama: string; petugas: number };
export type LokasiGrup = LokasiNode & { ruang: LokasiNode[] };
export type LokasiJenis = { jenis: number | null; label: string; petugas: number; grup: LokasiGrup[] };

/**
 * Pohon jenis → kelompok (7 digit) → ruang (9 digit) dari MASTER ruangan yang
 * aktif, bukan dari kunjungan: ruang yang sedang sepi tetap bisa dipilih. Jenis
 * yang tidak dikenal aplikasi dikumpulkan di "Lainnya" (`jenis` null).
 */
export function pohonLokasi(ruangan: PetaRuang, rows: readonly PenugasanRow[]): LokasiJenis[] {
  const perRuang = new Map<string, Set<string>>();
  for (const r of rows) {
    const s = perRuang.get(r.ruangan);
    if (s) s.add(r.perawat);
    else perRuang.set(r.ruangan, new Set([r.perawat]));
  }
  const jumlahOrang = (ruang: { id: string }[]) => new Set(ruang.flatMap((r) => [...(perRuang.get(r.id) ?? [])])).size;

  const perJenis = new Map<number | null, Map<string, LokasiGrup>>();
  for (const r of ruangan.values()) {
    if (!r.aktif) continue;
    const jenis = r.jenis != null && r.jenis in JENIS_KUNJUNGAN ? r.jenis : null;
    let grup = perJenis.get(jenis);
    if (!grup) perJenis.set(jenis, (grup = new Map()));
    const id = r.grupId ?? r.id.slice(0, 7);
    let g = grup.get(id);
    if (!g) grup.set(id, (g = { id, nama: r.grupNama ?? id, petugas: 0, ruang: [] }));
    g.ruang.push({ id: r.id, nama: r.nama, petugas: jumlahOrang([r]) });
  }

  const urutan = (j: number | null) => (j == null ? Infinity : (JENIS_KUNJUNGAN_ORDER as readonly number[]).indexOf(j));
  const perNama = (a: LokasiNode, b: LokasiNode) => a.nama.localeCompare(b.nama, "id", { numeric: true });
  return [...perJenis.entries()]
    .sort(([a], [b]) => urutan(a) - urutan(b))
    .map(([jenis, grup]) => {
      const daftar = [...grup.values()].sort(perNama);
      for (const g of daftar) {
        g.petugas = jumlahOrang(g.ruang);
        g.ruang.sort(perNama);
      }
      return {
        jenis,
        label: jenis == null ? "Lainnya" : JENIS_KUNJUNGAN[jenis].label,
        petugas: jumlahOrang(daftar.flatMap((g) => g.ruang)),
        grup: daftar,
      };
    });
}
