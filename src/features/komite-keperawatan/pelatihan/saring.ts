/**
 * Saringan halaman Kebutuhan Pelatihan — fungsi murni. Saringannya hidup di alamat halaman;
 * kata kunci pencarian tidak, karena isinya bisa nama orang (sama seperti Daftar Tenaga).
 */
import { PROFESI, type Profesi } from "@/server/modules/komite-keperawatan/komkep.constants";
import {
  bandingkanPelatihan,
  belumDilatih,
  hitungPeserta,
  urutanPrioritas,
  type HitunganPeserta,
} from "@/server/modules/komite-keperawatan/komkep.pelatihan.aturan";
import {
  DAFTAR_PRIORITAS,
  DAFTAR_STATUS_PESERTA,
  UNTUK,
  type Prioritas,
  type StatusPeserta,
  type Untuk,
} from "@/server/modules/komite-keperawatan/komkep.pelatihan.constants";
import type { KebutuhanPelatihan, PelatihanTampil, PesertaTampil, PetugasPelatihan } from "@/server/modules/komite-keperawatan/komkep.pelatihan.service";
import { cocokUnit, TANPA_UNIT } from "../daftar/saring";

/** Pengganti `null` di alamat dan di kunci tampilan: pelatihan yang belum dinilai komite. */
export const TANPA_PRIORITAS = "KOSONG";
export type KunciPrioritas = Prioritas | typeof TANPA_PRIORITAS;
export const DAFTAR_KUNCI_PRIORITAS: readonly KunciPrioritas[] = [...DAFTAR_PRIORITAS, TANPA_PRIORITAS];
export const kunciPrioritas = (p: Prioritas | null): KunciPrioritas => p ?? TANPA_PRIORITAS;

/** Pembagian orang di tab Petugas. Jumlah ketiganya = semua yang bertugas. */
export const KELOMPOK_PETUGAS = { KURANG: "Ada yang belum", SUDAH: "Sudah semua", TANPA: "Belum ada rencana" } as const;
export type KelompokPetugas = keyof typeof KELOMPOK_PETUGAS;
export const DAFTAR_KELOMPOK = Object.keys(KELOMPOK_PETUGAS) as KelompokPetugas[];

export type SaringPelatihan = {
  prioritas: KunciPrioritas | "";
  untuk: Untuk | "";
  status: StatusPeserta | "";
  profesi: Profesi | "";
  kelompok: KelompokPetugas | "";
  /** ID unit, nama kelompok unit, atau `TANPA_UNIT`. */
  unit: string;
  tahun: string;
};

const salahSatu = <K extends string>(v: string | null, daftar: readonly K[]): K | "" => daftar.find((k) => k === v) ?? "";
const kunci = <K extends string>(o: Record<K, unknown>) => Object.keys(o) as K[];

/** Baca saringan dari alamat; nilai yang tidak dikenal diabaikan. */
export function uraiSaringPelatihan(s: { get(k: string): string | null }, unitSah: ReadonlySet<string>, tahunSah: readonly number[]): SaringPelatihan {
  const unit = s.get("unit") ?? "";
  return {
    prioritas: salahSatu(s.get("prioritas"), DAFTAR_KUNCI_PRIORITAS),
    untuk: salahSatu(s.get("untuk"), kunci(UNTUK)),
    status: salahSatu(s.get("status"), DAFTAR_STATUS_PESERTA),
    profesi: salahSatu(s.get("profesi"), kunci(PROFESI)),
    kelompok: salahSatu(s.get("kelompok"), DAFTAR_KELOMPOK),
    unit: unitSah.has(unit) ? unit : "",
    tahun: salahSatu(s.get("tahun"), tahunSah.map(String)),
  };
}

const kataDari = (cari: string) => cari.toLowerCase().split(/\s+/).filter(Boolean);
const memuat = (teks: string, kata: readonly string[]) => kata.every((k) => teks.toLowerCase().includes(k));

const diUnit = (o: PetugasPelatihan, unit: string): boolean =>
  !unit || (unit === TANPA_UNIT ? !o.unit : cocokUnit(o.unit, unit) || cocokUnit(o.rangkap, unit));

export type PesertaLengkap = PesertaTampil & { orang: PetugasPelatihan };

export type BarisPelatihan = {
  pelatihan: PelatihanTampil;
  /** Menurut saringan unit dan tahun; dasar kemajuannya. */
  hitungan: HitunganPeserta;
  /** Banyaknya catatan peserta tanpa saringan apa pun, termasuk yang tidak lagi bertugas. */
  tercatat: number;
  /** Yang tampil di daftarnya: juga menurut status dan kata kunci. Yang tidak bertugas di belakang. */
  tampil: PesertaLengkap[];
};

export type HasilPelatihan = {
  kelompok: { prioritas: KunciPrioritas; baris: BarisPelatihan[]; kurang: number }[];
  /** Pelatihan per prioritas menurut saringan lain. */
  jumlahPrioritas: Record<KunciPrioritas | "SEMUA", number>;
  /** Orang per status menurut saringan lain. */
  jumlahStatus: Record<StatusPeserta, number>;
};

/**
 * Isi tab Pelatihan. `tahan` = peserta yang baru saja diubah: tetap tampil walau statusnya kini di
 * luar saringan, supaya barisnya (dan fokusnya) tidak hilang di tengah pekerjaan.
 */
export function saringPelatihan(
  d: Pick<KebutuhanPelatihan, "pelatihan" | "peserta" | "petugas" | "tahunIni">,
  s: SaringPelatihan,
  cari: string,
  tahan: ReadonlySet<string> = new Set(),
): HasilPelatihan {
  // `petugas` urut nama, jadi peserta tiap pelatihan juga.
  const urutan = new Map(d.petugas.map((o, i) => [o.id, { orang: o, i }]));
  const menurutPelatihan = Map.groupBy(
    d.peserta.flatMap((p): PesertaLengkap[] => {
      const o = urutan.get(p.tenagaId);
      return o ? [{ ...p, orang: o.orang }] : [];
    }),
    (p) => p.pelatihanId,
  );
  const kata = kataDari(cari);
  const jumlahPrioritas = { SEMUA: 0, TINGGI: 0, SEDANG: 0, RENDAH: 0, KOSONG: 0 };
  const jumlahStatus = { BELUM: 0, DIJADWALKAN: 0, SUDAH: 0, TIDAK_BERSEDIA: 0 };
  const lolos: BarisPelatihan[] = [];

  for (const pelatihan of d.pelatihan) {
    if (s.untuk && pelatihan.untuk !== s.untuk) continue;
    const semua = menurutPelatihan.get(pelatihan.id) ?? [];
    const lingkup = semua.filter((p) => diUnit(p.orang, s.unit) && (!s.tahun || String(p.tahun) === s.tahun));
    if ((s.unit || s.tahun) && lingkup.length === 0) continue;
    // Nama pelatihannya cocok → semua pesertanya; bila tidak, hanya orang yang namanya cocok.
    const cocok = memuat(pelatihan.nama, kata) ? lingkup : lingkup.filter((p) => memuat(p.orang.nama, kata));
    if (cocok.length === 0 && !memuat(pelatihan.nama, kata)) continue;

    const k = kunciPrioritas(pelatihan.prioritas);
    const sePrioritas = !s.prioritas || k === s.prioritas;
    if (sePrioritas) for (const p of cocok) if (p.orang.bertugas) jumlahStatus[p.status] += 1;

    const tampil = s.status ? cocok.filter((p) => (p.orang.bertugas && p.status === s.status) || tahan.has(p.id)) : cocok;
    if (s.status && tampil.length === 0) continue;
    jumlahPrioritas.SEMUA += 1;
    jumlahPrioritas[k] += 1;
    if (!sePrioritas) continue;

    tampil.sort((a, b) => Number(!a.orang.bertugas) - Number(!b.orang.bertugas) || urutan.get(a.tenagaId)!.i - urutan.get(b.tenagaId)!.i || a.tahun - b.tahun);
    const hitungan = hitungPeserta(lingkup.map((p) => ({ ...p, bertugas: p.orang.bertugas })), d.tahunIni);
    lolos.push({ pelatihan, hitungan, tercatat: semua.length, tampil });
  }

  const kelompok = [...Map.groupBy(lolos, (b) => b.pelatihan.prioritas)]
    .sort(([a], [b]) => urutanPrioritas(a) - urutanPrioritas(b))
    .map(([prioritas, baris]) => ({
      prioritas: kunciPrioritas(prioritas),
      kurang: baris.reduce((n, b) => n + b.hitungan.kurang, 0),
      baris: baris.sort((a, b) => bandingkanPelatihan({ nama: a.pelatihan.nama, hitungan: a.hitungan }, { nama: b.pelatihan.nama, hitungan: b.hitungan })),
    }));
  return { kelompok, jumlahPrioritas, jumlahStatus };
}

export type PelatihanDiikuti = { peserta: PesertaTampil; pelatihan: PelatihanTampil };

/** Belum dilatih dulu menurut prioritasnya, lalu yang sudah (terbaru di depan), lalu yang tidak bersedia. */
export function urutkanDiikuti(daftar: PelatihanDiikuti[]): PelatihanDiikuti[] {
  const golongan = (p: PesertaTampil) => (belumDilatih(p.status) ? 0 : p.status === "SUDAH" ? 1 : 2);
  return daftar.sort((a, b) => {
    const g = golongan(a.peserta) - golongan(b.peserta);
    if (g !== 0) return g;
    const dalam =
      golongan(a.peserta) === 0 ? urutanPrioritas(a.pelatihan.prioritas) - urutanPrioritas(b.pelatihan.prioritas) || a.peserta.tahun - b.peserta.tahun : b.peserta.tahun - a.peserta.tahun;
    return dalam || a.pelatihan.nama.localeCompare(b.pelatihan.nama, "id");
  });
}

/** Pelatihan orang-orang, siap tampil: ID orang → daftarnya. */
export function pelatihanPerOrang(d: Pick<KebutuhanPelatihan, "pelatihan" | "peserta">): Map<string, PelatihanDiikuti[]> {
  const pelatihan = new Map(d.pelatihan.map((p) => [p.id, p]));
  const hasil = Map.groupBy(
    d.peserta.flatMap((peserta) => {
      const p = pelatihan.get(peserta.pelatihanId);
      return p ? [{ peserta, pelatihan: p }] : [];
    }),
    (x) => x.peserta.tenagaId,
  );
  for (const isi of hasil.values()) urutkanDiikuti(isi);
  return hasil;
}

export type BarisPetugas = { orang: PetugasPelatihan; diikuti: PelatihanDiikuti[]; kelompok: KelompokPetugas };
export type HasilPetugas = { baris: BarisPetugas[]; jumlah: Record<KelompokPetugas | "SEMUA", number> };

/** Yang hanya "tidak bersedia" tidak punya rencana yang berjalan, jadi ikut "Belum ada rencana". */
function kelompokkan(diikuti: readonly PelatihanDiikuti[]): KelompokPetugas {
  if (diikuti.some((x) => belumDilatih(x.peserta.status))) return "KURANG";
  return diikuti.some((x) => x.peserta.status === "SUDAH") ? "SUDAH" : "TANPA";
}

/** Isi tab Petugas: hanya yang bertugas. Dengan saringan prioritas, hanya pelatihan berprioritas itu yang dilihat. */
export function saringPetugas(d: Pick<KebutuhanPelatihan, "pelatihan" | "peserta" | "petugas">, s: SaringPelatihan, cari: string): HasilPetugas {
  const semua = pelatihanPerOrang(d);
  const kata = kataDari(cari);
  const jumlah = { SEMUA: 0, KURANG: 0, SUDAH: 0, TANPA: 0 };
  const baris: BarisPetugas[] = [];
  for (const orang of d.petugas) {
    if (!orang.bertugas || (s.profesi && orang.profesi !== s.profesi) || !diUnit(orang, s.unit)) continue;
    const punya = (semua.get(orang.id) ?? []).filter((x) => !s.prioritas || kunciPrioritas(x.pelatihan.prioritas) === s.prioritas);
    if (s.prioritas && punya.length === 0) continue;
    // Nama orangnya cocok → semua pelatihannya; nama pelatihannya cocok → orangnya tetap tampil lengkap.
    if (!memuat(orang.nama, kata) && !punya.some((x) => memuat(x.pelatihan.nama, kata))) continue;
    const kelompok = kelompokkan(punya);
    jumlah.SEMUA += 1;
    jumlah[kelompok] += 1;
    if (!s.kelompok || s.kelompok === kelompok) baris.push({ orang, diikuti: punya, kelompok });
  }
  return { baris, jumlah };
}
