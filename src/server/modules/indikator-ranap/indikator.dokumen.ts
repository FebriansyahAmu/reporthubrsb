import "server-only";
import { stampWita } from "@/server/lib/excel";
import { MONTHS_ID } from "@/server/modules/rl41/rl41.constants";
import { INFO_LAPORAN, KETERANGAN_METODE, daftarIndikator, type KunciIndikator } from "./indikator.constants";
import type { Dasar, IndikatorResult, NilaiIndikator } from "./indikator.types";

/** Model dokumen ekspor BERSAMA (Excel & PDF): judul, meta, dan pembulatan satu sumber. */

export const judulIndikator = (r: IndikatorResult) => INFO_LAPORAN[r.jenis].judul;
export const subjudulIndikator = (r: IndikatorResult) =>
  r.instansi ? `${r.instansi.nama} · Kode RS ${r.instansi.kodeRs} · ${r.instansi.kota}` : "RSUD Bolaang Mongondow Timur";

const tglId = (ymd: string) =>
  new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${ymd}T00:00:00Z`));

/** "2026" atau "September 2026" */
export const labelPeriode = (kunci: string) => (kunci.length === 4 ? kunci : `${MONTHS_ID[Number(kunci.slice(5, 7)) - 1]} ${kunci.slice(0, 4)}`);

/** Dua desimal seperti contoh juknis. */
export const bulat2 = (n: number | null) => (n == null ? null : Math.round((n + Number.EPSILON) * 100) / 100);
const desimal = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const bulat = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });
export const teksNilai = (n: number | null) => (n == null ? "-" : desimal.format(n));
export const angkaId = (n: number) => bulat.format(n);

export const KUNCI_URUT: KunciIndikator[] = ["bor", "alos", "bto", "toi", "ndr", "gdr"];
export const nilaiUrut = (n: NilaiIndikator) => KUNCI_URUT.map((k) => n[k]);

/** Kolom dasar hitung, sama untuk Excel dan PDF. */
export const KOLOM_DASAR: { header: string; isi: (d: Dasar) => number }[] = [
  { header: "TT", isi: (d) => bulat2(d.tempatTidur)! },
  { header: "TT × hari", isi: (d) => d.hariTempatTidur },
  { header: "Hari perawatan", isi: (d) => d.hariPerawatan },
  { header: "Lama dirawat", isi: (d) => d.lamaDirawat },
  { header: "Pasien keluar", isi: (d) => d.keluar },
  { header: "Mati", isi: (d) => d.mati },
  { header: "Mati ≥48 jam", isi: (d) => d.matiLebih48 },
  { header: "Pindah ruang", isi: (d) => d.dipindahkan },
];

export const RUMUS =
  "BOR = hari perawatan × 100 ÷ (TT × hari); ALOS = lama dirawat ÷ pasien keluar; BTO = pasien keluar ÷ TT; " +
  "TOI = (TT × hari - hari perawatan) ÷ pasien keluar; NDR = mati ≥48 jam × 1000 ÷ pasien keluar; GDR = mati × 1000 ÷ pasien keluar. " +
  "Pasien keluar = hidup + mati, tanpa pindah ruang.";

export const teksIdeal = (r: IndikatorResult) =>
  `Nilai ideal: ${daftarIndikator(r.satuan)
    .map((i) => `${i.singkatan} ${i.teksIdeal}`)
    .join("; ")}.`;

export function metaIndikator(r: IndikatorResult, opts: { oleh: string; waktu: Date }): string[] {
  const c = r.catatan;
  const meta = [
    `Periode: ${r.judulPeriode} (${tglId(r.periode.from)} s.d. ${tglId(r.periode.to)})` +
      (r.periode.berjalan ? ` — belum berakhir: dihitung s.d. ${tglId(r.periode.sampai)} (${angkaId(r.periode.hari)} hari).` : ""),
    `Hari perawatan = ${KETERANGAN_METODE[r.metode]}. ${teksIdeal(r)}`,
  ];
  if (c.tanpaTempatTidur.length) meta.push(`PERHATIAN: jumlah tempat tidur masih 0 padahal ada pasien — ${c.tanpaTempatTidur.join(", ")}. Hari perawatannya ikut dihitung, tempat tidurnya tidak.`);
  if (c.tebakan.length) meta.push(`Ruang belum dipetakan di RL 3.2, kelompoknya diperkirakan dari nama: ${c.tebakan.join(", ")}.`);
  if (c.dikecualikan.length) meta.push(`Tidak dilaporkan menurut pemetaan RL 3.2: ${c.dikecualikan.join(", ")}.`);
  if (c.hariDiLuarRl32 > 0) meta.push(`${angkaId(c.hariDiLuarRl32)} hari perawatan di bed ekstra/transit atau tanpa bed ikut dihitung (RL 3.2 tidak menghitungnya).`);
  if (c.tanpaCaraPulang > 0) meta.push(`${angkaId(c.tanpaCaraPulang)} pasien keluar tanpa catatan cara pulang dihitung sebagai keluar hidup.`);
  meta.push(`Dibuat oleh ${opts.oleh}, ${stampWita(opts.waktu)} · Sumber: SIMGOS (hanya dibaca), jumlah tempat tidur yang ditetapkan di ReportHub, selebihnya menurut SIMGOS.`);
  return meta;
}

export const namaBerkasIndikator = (r: IndikatorResult, format: "xlsx" | "pdf") =>
  `${INFO_LAPORAN[r.jenis].berkas}_${r.periode.from.slice(0, r.satuan === "tahun" ? 4 : 7)}.${format}`;
