import "server-only";
import { stampWita } from "@/server/lib/excel";
import { buildReportPdf, loadInstansiLogo, type PdfColumnDef, type PdfTableSpec } from "@/server/lib/pdf";
import { JUDUL_RL319, KODE_TOTAL, KOLOM_RL319 } from "./rl319.constants";
import { angkaId, labelBulan, metaRl319, subjudulRl319 } from "./rl319.dokumen";
import type { Rl319DokMeta } from "./rl319.excel";
import { susunFormulir } from "./rl319.hitung";
import type { NilaiRl319, Rl319Result } from "./rl319.types";

/** PDF RL 3.19 (A4 potret, lebar terpakai ±523 pt): formulir lengkap, lalu per unit dan per bulan. */

const nz = (n: number) => (n === 0 ? "-" : angkaId(n));
const HEADER: Record<keyof NilaiRl319, string> = {
  keluar: "R. inap: keluar",
  lama: "R. inap: lama rawat",
  rj: "Rawat jalan",
  lab: "RJ: laborat.",
  rad: "RJ: radiologi",
  lain: "RJ: lain-lain",
};
const KOLOM = KOLOM_RL319.map((k): PdfColumnDef => ({ header: HEADER[k.ambil], width: 54, align: "right", maxLines: 1 }));
const sel = (n: NilaiRl319) => KOLOM_RL319.map((k) => nz(n[k.ambil]));

export async function buildRl319Pdf(r: Rl319Result, meta: Rl319DokMeta): Promise<Buffer> {
  const baris = susunFormulir(r.baris);
  const formulir: PdfTableSpec = {
    caption: "Rekapitulasi Cara Bayar",
    columns: [{ header: "No", width: 28, align: "center", maxLines: 1 }, { header: "Cara Pembayaran", width: 171, maxLines: 2 }, ...KOLOM],
    rows: baris.map((b) => [b.kode, b.nama, ...(b.jenis === "butir" ? sel(b.nilai) : KOLOM.map(() => ""))]),
    styles: baris.map((b) => (b.jenis === "kepala" ? [{ bold: true }, { bold: true }] : [])),
    totals: [KODE_TOTAL, "TOTAL", ...sel(r.total)],
    note: 'Rawat jalan = laboratorium + radiologi + lain-lain (poliklinik dan IGD yang tidak lanjut rawat inap). Lama rawat dalam hari. Tanda "-" = 0.',
  };
  const perUnit: PdfTableSpec = {
    caption: "Rekapitulasi per Unit",
    columns: [{ header: "Unit", width: 199, maxLines: 2 }, ...KOLOM],
    rows: r.unit.map((u) => [`${u.nama} (${u.layanan.toLowerCase()})`, ...sel(u.nilai)]),
    totals: ["TOTAL", ...sel(r.total)],
  };
  const perBulan: PdfTableSpec = {
    caption: "Rekapitulasi per Bulan",
    columns: [{ header: "Bulan", width: 199, maxLines: 1 }, ...KOLOM],
    rows: r.perBulan.map((b) => [labelBulan(b.bulan), ...sel(b.nilai)]),
    totals: ["TOTAL", ...sel(r.total)],
  };

  const logo = loadInstansiLogo();
  return buildReportPdf({
    title: JUDUL_RL319,
    subtitle: subjudulRl319(r),
    metaLines: metaRl319(r, { oleh: meta.by, waktu: stampWita(meta.generatedAt) }),
    tables: [formulir, perUnit, ...(r.perBulan.length > 1 ? [perBulan] : [])],
    footerNote: "Sumber: SIMGOS (hanya dibaca) · RL 3.19 cara bayar · AuditTrail RS BOLTIM",
    generatedAt: meta.generatedAt,
    orientation: "portrait",
    ...(logo ? { logo: { bytes: logo } } : {}),
  });
}
