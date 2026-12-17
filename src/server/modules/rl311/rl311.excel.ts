import "server-only";
import ExcelJS from "exceljs";
import { KODE_TOTAL } from "./rl311.constants";
import { barisFormulir, JUDUL_RL311, labelBarisSumber, labelBulan, metaRl311, subjudulRl311 } from "./rl311.dokumen";
import type { Rl311Result, SumberRl311 } from "./rl311.types";

/**
 * Workbook Excel RL 3.11 — sheet "RL 3.11" (formulir juknis: No, Jenis Kegiatan,
 * Jumlah + TOTAL 99), "Per Sumber" (tindakan/diagnosa SIMGOS → baris), dan
 * "Per Bulan" (bila periodenya lebih dari sebulan). Gaya visual sama dengan RL 3.8.
 */

const TEAL = "FF0F766E";
const ZEBRA = "FFF6F8FA";
const BORDER = "FFD7DEE5";
const INK = "FF1E293B";
const MUTED = "FF475569";
const SUBTLE = "FF64748B";
const WARN = "FFB45309";
const TOTAL_BG = "FFE8EEF0";

export type Rl311ExcelMeta = { generatedAt: Date; by: string; hanyaTerisi: boolean };

type Kolom = { header: string; lebar: number; kiri?: boolean; teks?: boolean };
type Baris = { sel: (string | number)[]; total?: boolean; redup?: boolean };

const garis = () => {
  const s = { style: "thin" as const, color: { argb: BORDER } };
  return { top: s, bottom: s, left: s, right: s };
};
const isi = (argb: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } });

function tulisSheet(wb: ExcelJS.Workbook, r: Rl311Result, meta: Rl311ExcelMeta, nama: string, kolom: Kolom[], baris: Baris[]) {
  const ws = wb.addWorksheet(nama, { pageSetup: { orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 } });
  kolom.forEach((k, i) => (ws.getColumn(i + 1).width = k.lebar));
  const lebar = kolom.reduce((s, k) => s + k.lebar, 0);
  let row = 1;
  const teks = (t: string, font: Partial<ExcelJS.Font>, tinggi?: number) => {
    ws.mergeCells(row, 1, row, kolom.length);
    const c = ws.getCell(row, 1);
    c.value = t;
    c.font = { name: "Calibri", ...font };
    c.alignment = { wrapText: true, vertical: "top" };
    if (tinggi) ws.getRow(row).height = tinggi;
    row++;
  };
  teks(JUDUL_RL311, { size: 13, bold: true, color: { argb: TEAL } }, 22);
  teks(subjudulRl311(r), { size: 10, color: { argb: SUBTLE } });
  for (const [i, line] of metaRl311(r, { oleh: meta.by, waktu: meta.generatedAt, hanyaTerisi: meta.hanyaTerisi && nama === "RL 3.11" }).entries()) {
    const awas = line.startsWith("PERHATIAN");
    teks(line, { size: 9.5, italic: i === 0, bold: awas, color: { argb: awas ? WARN : MUTED } }, 14 * Math.max(1, Math.ceil(line.length / (lebar * 1.05))));
  }
  row++;

  const kepala = row;
  ws.views = [{ state: "frozen", ySplit: kepala }];
  kolom.forEach((k, i) => {
    const c = ws.getCell(kepala, i + 1);
    c.value = k.header;
    c.font = { name: "Calibri", size: 9, bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = isi(TEAL);
    c.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    c.border = garis();
  });
  ws.getRow(kepala).height = 24;

  baris.forEach((b, ri) => {
    const er = ws.getRow(kepala + 1 + ri);
    b.sel.forEach((v, i) => {
      const k = kolom[i];
      const c = er.getCell(i + 1);
      c.value = v;
      if (k.teks) c.numFmt = "@";
      else if (typeof v === "number") c.numFmt = "0";
      c.font = { name: "Calibri", size: 9, bold: !!b.total, color: { argb: b.redup || v === 0 ? SUBTLE : INK } };
      c.alignment = { vertical: "middle", wrapText: !!k.kiri, horizontal: k.kiri ? "left" : typeof v === "number" ? "right" : "center" };
      c.border = garis();
      if (b.total) c.fill = isi(TOTAL_BG);
      else if (ri % 2 === 1) c.fill = isi(ZEBRA);
    });
  });
}

const tidakDihitung = (s: SumberRl311) =>
  [s.gugur > 0 && `${s.gugur} ditangani bedah mulut`, s.luar > 0 && `${s.luar} di ruang lain`].filter(Boolean).join("; ");

export async function buildRl311Excel(r: Rl311Result, meta: Rl311ExcelMeta): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "AuditTrail RS BOLTIM";
  wb.created = meta.generatedAt;

  // Angka tanpa pemisah ribuan: kolom angka SIRS membaca "1.470" sebagai 1,47.
  tulisSheet(
    wb,
    r,
    meta,
    "RL 3.11",
    [
      { header: "No", lebar: 7, teks: true },
      { header: "Jenis Kegiatan", lebar: 40, kiri: true },
      { header: "Jumlah", lebar: 12 },
    ],
    [
      ...barisFormulir(r, meta.hanyaTerisi).map((b): Baris => ({ sel: [b.kode, b.nama, b.jumlah] })),
      { sel: [KODE_TOTAL, "TOTAL", r.total], total: true },
    ],
  );

  const sumber = [...r.tindakan.filter((t) => t.n > 0 || t.luar > 0), ...r.diagnosa];
  tulisSheet(
    wb,
    r,
    meta,
    "Per Sumber",
    [
      { header: "Sumber", lebar: 11 },
      { header: "Kode", lebar: 9, teks: true },
      { header: "Tindakan / Diagnosa SIMGOS", lebar: 44, kiri: true },
      { header: "Baris RL 3.11", lebar: 28, kiri: true },
      { header: "Jumlah (tindakan / kunjungan)", lebar: 14 },
      { header: "Tidak dihitung", lebar: 24, kiri: true },
    ],
    sumber.map(
      (s): Baris => ({
        sel: [s.sumber === "tindakan" ? "Tindakan" : "Diagnosa", s.kode, s.nama, labelBarisSumber(s), s.n, tidakDihitung(s)],
        redup: s.rlId == null && s.status !== "belum",
      }),
    ),
  );

  if (r.bulan.length > 1) {
    tulisSheet(
      wb,
      r,
      meta,
      "Per Bulan",
      [
        { header: "No", lebar: 5, teks: true },
        { header: "Jenis Kegiatan", lebar: 26, kiri: true },
        ...r.bulan.map((m) => ({ header: labelBulan(m), lebar: 8 })),
        { header: "Jumlah", lebar: 9 },
      ],
      [
        ...r.baris.map((b): Baris => ({ sel: [b.kode, b.nama, ...b.perBulan, b.jumlah] })),
        { sel: [KODE_TOTAL, "TOTAL", ...r.totalPerBulan, r.total], total: true },
      ],
    );
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}
