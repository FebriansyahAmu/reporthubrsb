import "server-only";
import ExcelJS from "exceljs";
import { stampWita } from "@/server/lib/excel";
import { JUDUL_RL319, KODE_TOTAL, KOLOM_RL319 } from "./rl319.constants";
import { labelBulan, metaRl319, subjudulRl319 } from "./rl319.dokumen";
import { susunFormulir } from "./rl319.hitung";
import type { NilaiRl319, Rl319Result } from "./rl319.types";

/**
 * Workbook RL 3.19 — sheet "RL 3.19" (formulir juknis + TOTAL 99), "Per Unit", dan
 * "Per Bulan" (bila lebih dari sebulan). Gaya visual sama dengan laporan RL lain.
 */

const TEAL = "FF0F766E";
const TEAL_DK = "FF0B5A54";
const ZEBRA = "FFF6F8FA";
const BORDER = "FFD7DEE5";
const INK = "FF1E293B";
const MUTED = "FF475569";
const SUBTLE = "FF64748B";
const WARN = "FFB45309";
const TOTAL_BG = "FFE8EEF0";

export type Rl319DokMeta = { generatedAt: Date; by: string };

type KolomDepan = { header: string; lebar: number; kiri?: boolean; teks?: boolean };
type Baris = { depan: string[]; nilai: NilaiRl319 | null; tebal?: boolean };

const garis = () => {
  const s = { style: "thin" as const, color: { argb: BORDER } };
  return { top: s, bottom: s, left: s, right: s };
};
const isi = (argb: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } });

function tulisSheet(wb: ExcelJS.Workbook, r: Rl319Result, meta: Rl319DokMeta, nama: string, depan: KolomDepan[], baris: Baris[]) {
  const ws = wb.addWorksheet(nama, { pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 } });
  const LEBAR_ANGKA = 13;
  depan.forEach((k, i) => (ws.getColumn(i + 1).width = k.lebar));
  KOLOM_RL319.forEach((_, i) => (ws.getColumn(depan.length + 1 + i).width = LEBAR_ANGKA));
  const jumlahKolom = depan.length + KOLOM_RL319.length;
  const lebar = depan.reduce((s, k) => s + k.lebar, 0) + KOLOM_RL319.length * LEBAR_ANGKA;

  let row = 1;
  const teks = (t: string, font: Partial<ExcelJS.Font>, tinggi: number) => {
    ws.mergeCells(row, 1, row, jumlahKolom);
    const c = ws.getCell(row, 1);
    c.value = t;
    c.font = { name: "Calibri", ...font };
    c.alignment = { wrapText: true, vertical: "top" };
    ws.getRow(row).height = tinggi;
    row++;
  };
  teks(JUDUL_RL319, { size: 13, bold: true, color: { argb: TEAL } }, 22);
  teks(subjudulRl319(r), { size: 10, color: { argb: SUBTLE } }, 15);
  for (const line of metaRl319(r, { oleh: meta.by, waktu: stampWita(meta.generatedAt) })) {
    const awas = line.startsWith("PERHATIAN");
    teks(line, { size: 9.5, bold: awas, color: { argb: awas ? WARN : MUTED } }, 14 * Math.max(1, Math.ceil(line.length / (lebar * 1.05))));
  }
  row++;

  const h1 = row;
  const h2 = row + 1;
  ws.views = [{ state: "frozen", xSplit: depan.length, ySplit: h2 }];
  const kepala = (r1: number, c1: number, r2: number, c2: number, label: string, gelap = false) => {
    if (r1 !== r2 || c1 !== c2) ws.mergeCells(r1, c1, r2, c2);
    const c = ws.getCell(r1, c1);
    c.value = label;
    c.font = { name: "Calibri", size: 9, bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = isi(gelap ? TEAL_DK : TEAL);
    c.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    c.border = garis();
  };
  depan.forEach((k, i) => kepala(h1, i + 1, h2, i + 1, k.header));
  // Judul kolom seperti formulir: Rawat Inap (2), Jumlah Pasien Rawat Jalan (1), rinciannya (3).
  const k0 = depan.length + 1;
  kepala(h1, k0, h1, k0 + 1, "Pasien Rawat Inap");
  kepala(h1, k0 + 2, h2, k0 + 2, KOLOM_RL319[2].header);
  kepala(h1, k0 + 3, h1, k0 + 5, "Jumlah Pasien Rawat Jalan");
  KOLOM_RL319.forEach((k, i) => i !== 2 && kepala(h2, k0 + i, h2, k0 + i, k.header, true));
  ws.getRow(h1).height = 18;
  ws.getRow(h2).height = 28;

  baris.forEach((b, ri) => {
    const er = ws.getRow(h2 + 1 + ri);
    const sel = (i: number, v: string | number, k?: KolomDepan) => {
      const c = er.getCell(i);
      c.value = v;
      // Tanpa pemisah ribuan: kolom angka SIRS membaca "1.470" sebagai 1,47.
      c.numFmt = k?.teks ? "@" : "0";
      c.font = { name: "Calibri", size: 9, bold: !!b.tebal, color: { argb: v === 0 ? SUBTLE : INK } };
      c.alignment = { vertical: "middle", wrapText: !!k?.kiri, horizontal: k ? (k.kiri ? "left" : "center") : "right" };
      c.border = garis();
      if (b.tebal && b.nilai) c.fill = isi(TOTAL_BG);
      else if (ri % 2 === 1) c.fill = isi(ZEBRA);
    };
    b.depan.forEach((v, i) => sel(i + 1, v, depan[i]));
    KOLOM_RL319.forEach((k, i) => sel(k0 + i, b.nilai ? b.nilai[k.ambil] : ""));
  });
}

export async function buildRl319Excel(r: Rl319Result, meta: Rl319DokMeta): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "AuditTrail RS BOLTIM";
  wb.created = meta.generatedAt;

  tulisSheet(
    wb,
    r,
    meta,
    "RL 3.19",
    [
      { header: "No", lebar: 7, teks: true },
      { header: "Cara Pembayaran", lebar: 38, kiri: true },
    ],
    [
      ...susunFormulir(r.baris).map((b): Baris => ({ depan: [b.kode, b.nama], nilai: b.jenis === "butir" ? b.nilai : null, tebal: b.jenis === "kepala" })),
      { depan: [KODE_TOTAL, "TOTAL"], nilai: r.total, tebal: true },
    ],
  );
  tulisSheet(
    wb,
    r,
    meta,
    "Per Unit",
    [
      { header: "Layanan", lebar: 14, kiri: true },
      { header: "Unit", lebar: 34, kiri: true },
    ],
    [...r.unit.map((u): Baris => ({ depan: [u.layanan, u.nama], nilai: u.nilai })), { depan: ["", "TOTAL"], nilai: r.total, tebal: true }],
  );
  if (r.perBulan.length > 1) {
    tulisSheet(
      wb,
      r,
      meta,
      "Per Bulan",
      [{ header: "Bulan", lebar: 22, kiri: true }],
      [...r.perBulan.map((b): Baris => ({ depan: [labelBulan(b.bulan)], nilai: b.nilai })), { depan: ["TOTAL"], nilai: r.total, tebal: true }],
    );
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}
