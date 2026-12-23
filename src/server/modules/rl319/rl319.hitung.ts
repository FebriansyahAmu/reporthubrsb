/**
 * Perhitungan murni RL 3.19 (tanpa I/O, diuji unit): agregat SIMGOS per cara bayar
 * dikelompokkan ke baris formulir memakai pemetaan petugas atau bawaan.
 * Aturan: Juknis SIRS 6.3 hal. 52–53.
 */
import { bulanDalam } from "@/server/modules/indikator-ranap/indikator.hitung";
import {
  BUTIR_BY_ID,
  BUTIR_RL319,
  JK_IGD,
  JK_LAB,
  JK_POLIKLINIK,
  JK_RADIOLOGI,
  KEPALA_RL319,
  KOLOM_RL319,
  NAMA_TIDAK_TERCATAT,
  PENJAMIN_TIDAK_TERCATAT,
  saranPenjamin,
} from "./rl319.constants";
import type {
  AgregatInap,
  AgregatJalan,
  BarisRl319,
  CatatanRl319,
  NilaiRl319,
  PenjaminRl319,
  PenjaminRow,
  PetaTersimpan,
  Rl319Result,
  StatusPeta,
  UnitRl319,
} from "./rl319.types";

export const nilaiKosong = (): NilaiRl319 => ({ keluar: 0, lama: 0, rj: 0, lab: 0, rad: 0, lain: 0 });
export const adaNilai = (n: NilaiRl319) => n.keluar > 0 || n.rj > 0;

function tambah(ke: NilaiRl319, n: Partial<NilaiRl319>) {
  for (const { ambil } of KOLOM_RL319) ke[ambil] += n[ambil] ?? 0;
}

/** Pemetaan yang berlaku untuk satu cara bayar: tetapan petugas, lalu saran dari nama. */
export function petaEfektif(id: number, nama: string, peta: PetaTersimpan): { status: StatusPeta; rlId: number | null; saran: number | null } {
  const saran = saranPenjamin(id, nama);
  const t = peta.get(id);
  if (t === null) return { status: "dikecualikan", rlId: null, saran };
  if (t !== undefined && BUTIR_BY_ID.has(t)) return { status: "terpetakan", rlId: t, saran };
  return { status: saran == null ? "belum" : "bawaan", rlId: saran, saran };
}

/** Kolom rawat jalan menurut ruang tujuan: laboratorium, radiologi, selebihnya lain-lain (juknis butir 4). */
const kolomJalan = (jenis: number) => (jenis === JK_LAB ? "lab" : jenis === JK_RADIOLOGI ? "rad" : "lain");

/** Semua cara bayar: yang ada di master, ditambah yang hanya muncul di data (termasuk "tidak tercatat"). */
export function gabungPenjamin(master: readonly PenjaminRow[], dipakai: Iterable<number>): PenjaminRow[] {
  const out = [...master];
  const ada = new Set(master.map((p) => p.id));
  for (const id of dipakai) {
    if (ada.has(id)) continue;
    ada.add(id);
    out.push({ id, nama: id === PENJAMIN_TIDAK_TERCATAT ? NAMA_TIDAK_TERCATAT : `Cara bayar ${id}`, aktif: false });
  }
  return out;
}

export type MasukanRl319 = {
  from: string;
  to: string;
  master: readonly PenjaminRow[];
  peta: PetaTersimpan;
  jalan: readonly AgregatJalan[];
  inap: readonly AgregatInap[];
};

export function susunRl319(m: MasukanRl319): Pick<Rl319Result, "baris" | "total" | "unit" | "perBulan" | "penjamin" | "catatan"> {
  const daftar = gabungPenjamin(m.master, [...m.jalan, ...m.inap].map((x) => x.penjamin));
  const penjamin = new Map<number, PenjaminRl319>(
    daftar.map((p) => {
      const { status, rlId } = petaEfektif(p.id, p.nama, m.peta);
      return [p.id, { ...p, status, rlId, nilai: nilaiKosong() }];
    }),
  );
  const baris = new Map<number, BarisRl319>(BUTIR_RL319.map((b) => [b.id, { ...b, nilai: nilaiKosong(), sumber: [] }]));
  for (const p of penjamin.values()) if (p.rlId != null) baris.get(p.rlId)!.sumber.push(p.nama);

  const total = nilaiKosong();
  const unit = new Map<string, UnitRl319>();
  const perBulan = new Map(bulanDalam(m.from, m.to).map((b) => [b, nilaiKosong()]));
  const catatan: CatatanRl319 = { igdLanjut: 0, poliLanjut: 0, labRujukan: 0, radRujukan: 0, ganda: 0 };

  /** Masukkan ke cara bayarnya; ke formulir, unit, dan bulan hanya bila cara bayarnya dilaporkan. */
  const catat = (x: { penjamin: number; ruangan: string; nama: string; bulan: string; ganda: number }, layanan: UnitRl319["layanan"], n: Partial<NilaiRl319>) => {
    const p = penjamin.get(x.penjamin)!;
    tambah(p.nilai, n);
    if (p.rlId == null) return false;
    const u = unit.get(x.ruangan) ?? { id: x.ruangan, nama: x.nama || x.ruangan, layanan, nilai: nilaiKosong() };
    unit.set(x.ruangan, u);
    for (const ke of [baris.get(p.rlId)!.nilai, total, u.nilai, perBulan.get(x.bulan)]) if (ke) tambah(ke, n);
    catatan.ganda += x.ganda;
    return true;
  };

  for (const x of m.jalan) {
    // Juknis butir 4: pasien rawat darurat yang lanjut rawat inap dihitung di rawat inap, bukan di sini.
    if (x.jenis === JK_IGD && x.lanjut) {
      catatan.igdLanjut += x.n;
      continue;
    }
    const kolom = kolomJalan(x.jenis);
    if (!catat(x, "Rawat Jalan", { rj: x.n, [kolom]: x.n })) continue;
    if (x.jenis === JK_POLIKLINIK && x.lanjut) catatan.poliLanjut += x.n;
    if (kolom === "lain") {
      catatan.labRujukan += x.lab;
      catatan.radRujukan += x.rad;
    }
  }
  for (const x of m.inap) catat(x, "Rawat Inap", { keluar: x.keluar, lama: x.lama });

  return {
    baris: [...baris.values()],
    total,
    unit: [...unit.values()].sort(
      (a, b) => a.layanan.localeCompare(b.layanan) || b.nilai.keluar + b.nilai.rj - (a.nilai.keluar + a.nilai.rj) || a.nama.localeCompare(b.nama, "id"),
    ),
    perBulan: [...perBulan].map(([bulan, nilai]) => ({ bulan, nilai })),
    penjamin: [...penjamin.values()],
    catatan,
  };
}

/** Cara bayar yang dipakai pada periode tetapi belum punya baris: pasiennya tidak masuk laporan. */
export const belumDipetakan = (r: Pick<Rl319Result, "penjamin">) => r.penjamin.filter((p) => p.status === "belum" && adaNilai(p.nilai));

/** Cara bayar yang sengaja tidak dilaporkan dan dipakai pada periode. */
export const dikecualikan = (r: Pick<Rl319Result, "penjamin">) => r.penjamin.filter((p) => p.status === "dikecualikan" && adaNilai(p.nilai));

/** Butir formulir yang tidak punya cara bayar SIMGOS, jadi pasti 0. */
export const barisTanpaSumber = (r: Pick<Rl319Result, "baris">) => r.baris.filter((b) => b.sumber.length === 0);

export type BarisFormulir = { jenis: "kepala"; kode: string; nama: string } | ({ jenis: "butir" } & BarisRl319);

/** Formulir lengkap dengan baris judul "2 Asuransi" dan "4 Gratis". */
export const susunFormulir = (baris: readonly BarisRl319[]): BarisFormulir[] =>
  baris.flatMap((b): BarisFormulir[] => [
    ...KEPALA_RL319.filter((k) => k.sebelum === b.id).map((k) => ({ jenis: "kepala" as const, kode: k.kode, nama: k.nama })),
    { jenis: "butir", ...b },
  ]);
