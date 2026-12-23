import { MONTHS_ID } from "@/server/modules/rl41/rl41.constants";
import { barisTanpaSumber, belumDipetakan, dikecualikan } from "./rl319.hitung";
import type { Rl319Result } from "./rl319.types";

/** Teks bersama layar, Excel, dan PDF — supaya penjelasan angkanya selalu sama. Murni, aman untuk klien. */

const angkaFmt = new Intl.NumberFormat("id-ID");
export const angkaId = (n: number) => angkaFmt.format(n);

export const subjudulRl319 = (r: Rl319Result) =>
  r.instansi ? `${r.instansi.nama} · Kode RS ${r.instansi.kodeRs} · ${r.instansi.kota}` : "RSUD Bolaang Mongondow Timur";

/** "September 2026" */
export const labelBulan = (m: string) => `${MONTHS_ID[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;

const tglId = (ymd: string) =>
  new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${ymd}T00:00:00Z`));

/** Pasien yang tidak masuk laporan karena cara bayarnya belum punya baris. */
export const teksBelum = (r: Rl319Result) =>
  belumDipetakan(r)
    .map((p) => `${p.nama} (${angkaId(p.nilai.rj)} rawat jalan, ${angkaId(p.nilai.keluar)} rawat inap)`)
    .join("; ");

/** Hal pada data yang memengaruhi cara membaca angkanya. */
export function catatanRl319(r: Rl319Result): string[] {
  const c = r.catatan;
  const kosong = barisTanpaSumber(r);
  const luar = dikecualikan(r);
  const rujukan = [c.labRujukan > 0 && `${angkaId(c.labRujukan)} di laboratorium`, c.radRujukan > 0 && `${angkaId(c.radRujukan)} di radiologi`].filter(Boolean).join(" dan ");
  return [
    r.periode.berjalan && "Periode ini belum berakhir: pasien dihitung sampai hari ini.",
    "Kolom Laboratorium dan Radiologi hanya berisi pasien yang mendaftar langsung ke sana." +
      (rujukan ? ` Pasien di kolom Lain-lain yang juga diperiksa: ${rujukan}. Mereka tidak dihitung dua kali.` : ""),
    c.igdLanjut > 0 && `${angkaId(c.igdLanjut)} pasien IGD lanjut rawat inap, jadi tidak dihitung sebagai pasien rawat jalan.`,
    c.poliLanjut > 0 && `${angkaId(c.poliLanjut)} pasien poliklinik kemudian dirawat inap dan tetap dihitung di Lain-lain, sesuai aturan SIMGOS.`,
    c.ganda > 0 && `${angkaId(c.ganda)} pasien punya lebih dari satu cara bayar: dihitung sekali, menurut yang terakhir dicatat.`,
    luar.length > 0 &&
      `Tidak dilaporkan menurut pemetaan: ${luar.map((p) => `${p.nama} (${angkaId(p.nilai.rj)} rawat jalan, ${angkaId(p.nilai.keluar)} rawat inap)`).join("; ")}.`,
    kosong.length > 0 &&
      kosong.length < r.baris.length &&
      `Tidak ada cara bayar di SIMGOS untuk baris ${kosong.map((b) => b.kode).join(", ")}, jadi isinya 0. Bila ada pasien seperti itu, jumlahnya perlu diambil dari catatan kasir.`,
    !r.petaSiap && "Tabel pemetaan cara bayar belum dibuat di database aplikasi, jadi dipakai pemetaan bawaan.",
  ].filter((x): x is string => !!x);
}

export function metaRl319(r: Rl319Result, opts: { oleh: string; waktu: string }): string[] {
  const belum = teksBelum(r);
  return [
    `Periode: ${r.judulPeriode} (${tglId(r.periode.from)} s.d. ${tglId(r.periode.to)})` + (r.satuan !== "Tahun" ? ". Formulir RL 3.19 dilaporkan tahunan." : ""),
    ...(belum ? [`PERHATIAN: cara bayar belum dipetakan sehingga pasiennya tidak terhitung — ${belum}.`] : []),
    ...catatanRl319(r),
    `Dibuat oleh ${opts.oleh}, ${opts.waktu} · Sumber: SIMGOS (hanya dibaca), pengganti SP LaporanRL319Revisi dengan pemetaan ReportHub.`,
  ];
}

/** Nama berkas aman (tanggal sudah tervalidasi schema). */
export const namaBerkasRl319 = (r: Rl319Result, format: "xlsx" | "pdf") => `RL-3.19_Cara-Bayar_${r.periode.from}_sd_${r.periode.to}.${format}`;
