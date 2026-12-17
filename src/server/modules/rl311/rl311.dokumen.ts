import "server-only";
import { stampWita } from "@/server/lib/excel";
import { MONTHS_ID } from "@/server/modules/rl41/rl41.constants";
import { BUTIR_BY_ID, JUDUL_RL311 } from "./rl311.constants";
import { belumDipetakan } from "./rl311.hitung";
import type { BarisRl311, Rl311Result, SumberRl311 } from "./rl311.types";

/** Model dokumen ekspor BERSAMA (Excel & PDF) — judul, meta, baris, nama berkas satu sumber. */

export { JUDUL_RL311 };

const angkaFmt = new Intl.NumberFormat("id-ID");
export const angkaId = (n: number) => angkaFmt.format(n);

export const subjudulRl311 = (r: Rl311Result) =>
  r.instansi ? `${r.instansi.nama} · Kode RS ${r.instansi.kodeRs} · ${r.instansi.kota}` : "RSUD Bolaang Mongondow Timur";

const tglId = (ymd: string) =>
  new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${ymd}T00:00:00Z`),
  );

/** "Jan 2026" */
export const labelBulan = (m: string) => `${MONTHS_ID[Number(m.slice(5, 7)) - 1].slice(0, 3)} ${m.slice(0, 4)}`;

export const adaKegiatan = (b: BarisRl311) => b.jumlah > 0;

/** Butir formulir; `hanyaTerisi` membuang yang bernilai 0. */
export const barisFormulir = (r: Rl311Result, hanyaTerisi = false) => (hanyaTerisi ? r.baris.filter(adaKegiatan) : r.baris);

/** "Tindakan" / "Diagnosa (per kunjungan)" + keterangan asal angka per baris. */
export function asalBaris(b: BarisRl311): string {
  const asal = [b.dariTindakan > 0 && `tindakan ${angkaId(b.dariTindakan)}`, b.dariDiagnosa > 0 && `diagnosa ${angkaId(b.dariDiagnosa)} kunjungan`];
  return asal.filter(Boolean).join(", ");
}

export const labelBarisSumber = (s: SumberRl311) =>
  s.rlId != null
    ? `${s.rlId}. ${BUTIR_BY_ID.get(s.rlId)!.nama}`
    : s.status === "belum"
      ? "Belum dipetakan"
      : "Tidak dilaporkan";

export function metaRl311(r: Rl311Result, opts: { oleh: string; waktu: Date; hanyaTerisi?: boolean }): string[] {
  const ruang = r.ruang.map((x) => x.nama).join(", ") || "(tidak ditemukan)";
  const meta = [
    `Periode: ${r.judulPeriode} (${tglId(r.periode.from)} s.d. ${tglId(r.periode.to)})` +
      (r.periode.berjalan ? " — periode belum berakhir: kegiatan dihitung s.d. hari ini." : "") +
      (r.satuan !== "Tahun" ? " Formulir RL 3.11 dilaporkan tahunan." : ""),
    `Sumber: ${ruang} — ${angkaId(r.kunjungan)} kunjungan. Satu tindakan yang dicatat = satu kegiatan. ` +
      "Pengobatan Periodontal, Pengobatan Abses, dan Penyakit Mulut tidak punya tindakan di SIMGOS: dihitung satu per kunjungan dari diagnosanya " +
      "(abses yang ditangani dengan tindakan bedah mulut tidak dihitung lagi sebagai pengobatan abses).",
  ];
  const nol = opts.hanyaTerisi ? r.baris.filter((b) => !adaKegiatan(b)).length : 0;
  if (nol > 0) meta.push(`${angkaId(nol)} dari ${angkaId(r.baris.length)} baris formulir bernilai 0 dan tidak ditampilkan.`);
  if (r.luar > 0) meta.push(`${angkaId(r.luar)} tindakan gigi yang dicatat di ruang lain tidak dihitung (juknis: sumber Poliklinik Gigi dan Mulut).`);
  const belum = belumDipetakan(r);
  if (belum.length > 0) {
    meta.push(`PERHATIAN: tindakan gigi belum dipetakan sehingga tidak terhitung — ${belum.map((t) => `${t.nama} (${angkaId(t.n)})`).join(", ")}.`);
  }
  meta.push(
    `Dibuat oleh ${opts.oleh}, ${stampWita(opts.waktu)} · Sumber: SIMGOS (hanya dibaca) · pengganti SP LaporanRL311Revisi dengan pemetaan ReportHub.`,
  );
  return meta;
}

/** Nama berkas aman (tanggal sudah tervalidasi schema). */
export const namaBerkasRl311 = (r: Rl311Result, format: "xlsx" | "pdf") =>
  `RL-3.11_Gigi-Mulut_${r.periode.from}_sd_${r.periode.to}.${format}`;
