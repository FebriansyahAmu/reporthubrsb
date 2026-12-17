import "server-only";
import { buildReportPdf, loadInstansiLogo, type PdfColumnDef, type PdfTableSpec } from "@/server/lib/pdf";
import { KODE_TOTAL } from "./rl311.constants";
import { angkaId, asalBaris, JUDUL_RL311, labelBarisSumber, metaRl311, subjudulRl311 } from "./rl311.dokumen";
import type { Rl311Result } from "./rl311.types";

/** PDF RL 3.11 (A4 potret): formulir lengkap 16 butir + TOTAL, lalu rekap per tindakan & diagnosa SIMGOS. */

export type Rl311PdfMeta = { generatedAt: Date; by: string };

const nz = (n: number) => (n === 0 ? "-" : angkaId(n));
const num = (header: string, width: number): PdfColumnDef => ({ header, width, align: "right", maxLines: 1 });

export async function buildRl311Pdf(r: Rl311Result, meta: Rl311PdfMeta): Promise<Buffer> {
  // Lebar halaman potret A4 yang terpakai ±523 pt.
  const formulir: PdfTableSpec = {
    caption: "Rekapitulasi Kegiatan Pelayanan Gigi dan Mulut",
    columns: [
      { header: "No", width: 34, align: "center", maxLines: 1 },
      { header: "Jenis Kegiatan", width: 200, maxLines: 2 },
      num("Jumlah", 70),
      { header: "Asal angka", width: 219, maxLines: 2 },
    ],
    rows: r.baris.map((b) => [b.kode, b.nama, nz(b.jumlah), asalBaris(b)]),
    styles: r.baris.map(() => [null, null, null, { color: "#64748B" }]),
    totals: [KODE_TOTAL, "TOTAL", nz(r.total), ""],
    note: 'Tanda "-" berarti tidak ada kegiatan pada periode. Diagnosa dihitung satu per kunjungan.',
  };

  const ABU = { color: "#64748B" };
  const sumber = [...r.tindakan.filter((t) => t.n > 0 || t.luar > 0), ...r.diagnosa];
  const perSumber: PdfTableSpec = {
    caption: "Rekapitulasi per Tindakan dan Diagnosa SIMGOS",
    columns: [
      { header: "Sumber", width: 52, maxLines: 1 },
      { header: "Tindakan / Diagnosa", width: 205, maxLines: 2 },
      { header: "Baris RL 3.11", width: 150, maxLines: 2 },
      num("Jumlah", 50),
      { header: "Tidak dihitung", width: 66, align: "right", maxLines: 2 },
    ],
    rows: sumber.map((s) => [
      s.sumber === "tindakan" ? "Tindakan" : "Diagnosa",
      `${s.kode} ${s.nama}`,
      labelBarisSumber(s),
      nz(s.n),
      nz(s.gugur + s.luar),
    ]),
    styles: sumber.map((s) => (s.status === "belum" ? [null, null, { color: "#B45309", bold: true }] : s.rlId == null ? [ABU, ABU, ABU, ABU] : [])),
    note: "Jumlah tindakan = banyaknya tindakan; diagnosa = banyaknya kunjungan. Tidak dihitung = dicatat di ruang lain atau abses yang ditangani dengan tindakan bedah mulut.",
  };

  const logo = loadInstansiLogo();
  return buildReportPdf({
    title: JUDUL_RL311,
    subtitle: subjudulRl311(r),
    metaLines: metaRl311(r, { oleh: meta.by, waktu: meta.generatedAt }),
    tables: [formulir, perSumber],
    footerNote: "Sumber: SIMGOS (hanya dibaca) · RL 3.11 gigi dan mulut · AuditTrail RS BOLTIM",
    generatedAt: meta.generatedAt,
    orientation: "portrait",
    ...(logo ? { logo: { bytes: logo } } : {}),
  });
}
