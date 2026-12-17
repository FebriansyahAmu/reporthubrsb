/**
 * Perhitungan RL 3.11 — fungsi murni (tanpa DB), dipakai server dan diuji langsung.
 * Satu baris tindakan = satu kegiatan (rincian tagihan selalu berjumlah 1);
 * baris dari diagnosa dihitung sekali per kunjungan.
 */
import {
  BUTIR_BY_ID,
  BUTIR_RL311,
  DIAGNOSA_GUGUR_OLEH,
  rapikanKode,
  saranDiagnosa,
  saranTindakan,
  type SumberPeta,
} from "./rl311.constants";
import type {
  BarisRl311,
  CatatanDiagnosa,
  CatatanTindakan,
  PetaEfektif,
  PetaTersimpan,
  Rl311Hitung,
  SumberRl311,
  TindakanMaster,
} from "./rl311.types";

export const kunciPeta = (sumber: SumberPeta, kode: string) => `${sumber}:${kode}`;

/** Pemetaan yang berlaku: pilihan petugas bila ada, selain itu saran bawaan. */
export function petaEfektif(sumber: SumberPeta, kode: string, nama: string, jenis: number, tersimpan: PetaTersimpan): PetaEfektif {
  const saran = sumber === "tindakan" ? saranTindakan(nama, jenis) : saranDiagnosa(kode);
  const k = kunciPeta(sumber, kode);
  if (tersimpan.has(k)) {
    const rlId = tersimpan.get(k) ?? null;
    // Baris yang tak dikenal (data lama) diperlakukan seperti dikecualikan.
    return rlId != null && BUTIR_BY_ID.has(rlId) ? { rlId, status: "terpetakan", saran } : { rlId: null, status: "dikecualikan", saran };
  }
  if (typeof saran === "number") return { rlId: saran, status: "bawaan", saran };
  // Diagnosa tanpa saran = memang tidak dilaporkan; tindakan gigi tanpa saran = belum dipetakan.
  return { rlId: null, status: saran === "abaikan" || sumber === "diagnosa" ? "bawaan" : "belum", saran };
}

/** Bulan "YYYY-MM" dari `from` s.d. `to` (YYYY-MM-DD). */
export function daftarBulan(from: string, to: string): string[] {
  const out: string[] = [];
  let t = Number(from.slice(0, 4));
  let b = Number(from.slice(5, 7));
  const akhir = to.slice(0, 7);
  for (;;) {
    const m = `${t}-${String(b).padStart(2, "0")}`;
    out.push(m);
    if (m >= akhir || out.length > 24) break;
    b = b === 12 ? 1 : b + 1;
    if (b === 1) t++;
  }
  return out;
}

const urut = <T extends { n: number; nama: string }>(xs: T[]) => xs.sort((a, b) => b.n - a.n || a.nama.localeCompare(b.nama, "id"));

export function susunRl311(input: {
  from: string;
  to: string;
  master: readonly TindakanMaster[];
  namaIcd: ReadonlyMap<string, string>;
  peta: PetaTersimpan;
  tindakan: readonly CatatanTindakan[];
  diagnosa: readonly CatatanDiagnosa[];
  /** Tindakan gigi di ruang lain: id → banyaknya. */
  luar: ReadonlyMap<number, number>;
  kunjungan: number;
}): Rl311Hitung {
  const bulan = daftarBulan(input.from, input.to);
  const iBulan = new Map(bulan.map((m, i) => [m, i]));
  const master = new Map(input.master.map((t) => [t.id, t]));

  const baris = new Map<number, BarisRl311>(
    BUTIR_RL311.map((b) => [b.id, { ...b, jumlah: 0, dariTindakan: 0, dariDiagnosa: 0, perBulan: bulan.map(() => 0), sumber: [] }]),
  );
  const tambah = (rlId: number, m: string, dari: "dariTindakan" | "dariDiagnosa") => {
    const b = baris.get(rlId)!;
    b.jumlah++;
    b[dari]++;
    const i = iBulan.get(m);
    if (i != null) b.perBulan[i]++;
  };

  // Tindakan
  const tindakan = new Map<number, SumberRl311>();
  const barisPerKunjungan = new Map<string, Set<number>>();
  for (const c of input.tindakan) {
    let s = tindakan.get(c.tindakan);
    if (!s) {
      const t = master.get(c.tindakan);
      const nama = t?.nama ?? `Tindakan ${c.tindakan}`;
      const e = petaEfektif("tindakan", String(c.tindakan), nama, t?.jenis ?? -1, input.peta);
      s = { sumber: "tindakan", kode: String(c.tindakan), nama, rlId: e.rlId, status: e.status, n: 0, gugur: 0, luar: 0 };
      tindakan.set(c.tindakan, s);
    }
    s.n++;
    if (s.rlId == null) continue;
    tambah(s.rlId, c.bulan, "dariTindakan");
    const set = barisPerKunjungan.get(c.nopen) ?? new Set<number>();
    set.add(s.rlId);
    barisPerKunjungan.set(c.nopen, set);
  }
  // Tindakan yang dipetakan tapi hanya tercatat di ruang lain tetap tampil (keterangan).
  for (const [id, n] of input.luar) {
    let s = tindakan.get(id);
    if (!s) {
      const t = master.get(id);
      const nama = t?.nama ?? `Tindakan ${id}`;
      const e = petaEfektif("tindakan", String(id), nama, t?.jenis ?? -1, input.peta);
      if (e.rlId == null) continue;
      s = { sumber: "tindakan", kode: String(id), nama, rlId: e.rlId, status: e.status, n: 0, gugur: 0, luar: 0 };
      tindakan.set(id, s);
    }
    s.luar = n;
  }

  // Diagnosa: satu kunjungan dihitung sekali per baris, walau berkode lebih dari satu.
  const diagnosa = new Map<string, SumberRl311>();
  const sudah = new Set<string>();
  const sumberBaris = new Map<string, number>();
  for (const c of input.diagnosa) {
    const kode = rapikanKode(c.kode);
    let s = diagnosa.get(kode);
    if (!s) {
      const nama = input.namaIcd.get(kode) ?? kode;
      const e = petaEfektif("diagnosa", kode, nama, -1, input.peta);
      s = { sumber: "diagnosa", kode, nama, rlId: e.rlId, status: e.status, n: 0, gugur: 0, luar: 0 };
      diagnosa.set(kode, s);
    }
    s.n++;
    if (s.rlId == null) continue;
    const gugurOleh = DIAGNOSA_GUGUR_OLEH.get(s.rlId) ?? [];
    const tindakanKunjungan = barisPerKunjungan.get(c.nopen);
    if (gugurOleh.some((r) => tindakanKunjungan?.has(r))) {
      s.gugur++;
      continue;
    }
    const k = `${c.nopen}|${s.rlId}`;
    if (sudah.has(k)) continue;
    sudah.add(k);
    tambah(s.rlId, c.bulan, "dariDiagnosa");
    sumberBaris.set(`${s.rlId}|${kode}`, (sumberBaris.get(`${s.rlId}|${kode}`) ?? 0) + 1);
  }

  for (const s of tindakan.values()) {
    if (s.rlId != null && s.n > 0) baris.get(s.rlId)!.sumber.push({ sumber: "tindakan", kode: s.kode, nama: s.nama, n: s.n });
  }
  for (const [k, n] of sumberBaris) {
    const [rl, kode] = k.split("|");
    baris.get(Number(rl))!.sumber.push({ sumber: "diagnosa", kode, nama: diagnosa.get(kode)!.nama, n });
  }
  const semua = [...baris.values()];
  for (const b of semua) urut(b.sumber);

  return {
    baris: semua,
    total: semua.reduce((s, b) => s + b.jumlah, 0),
    bulan,
    totalPerBulan: bulan.map((_, i) => semua.reduce((s, b) => s + b.perBulan[i], 0)),
    tindakan: urut([...tindakan.values()]),
    diagnosa: urut([...diagnosa.values()]),
    kunjungan: input.kunjungan,
    luar: [...input.luar.entries()].filter(([id]) => tindakan.get(id)?.rlId != null).reduce((s, [, n]) => s + n, 0),
  };
}

/** Tindakan gigi yang dipakai pada periode tapi belum dipetakan (tidak terhitung). */
export const belumDipetakan = (r: Pick<Rl311Hitung, "tindakan">) => r.tindakan.filter((t) => t.status === "belum" && t.n > 0);
