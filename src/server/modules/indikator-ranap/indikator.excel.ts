import "server-only";
import ExcelJS from "exceljs";
import { daftarIndikator, KELOMPOK_BY_ID, KODE_RATA, LABEL_SUMBER_TT } from "./indikator.constants";
import {
  bulat2,
  judulIndikator,
  KOLOM_DASAR,
  labelPeriode,
  metaIndikator,
  nilaiUrut,
  RUMUS,
  subjudulIndikator,
} from "./indikator.dokumen";
import type { Dasar, IndikatorResult } from "./indikator.types";

/**
 * Workbook RL 1.2 / RL 3.1 — sheet formulir, "Dasar Hitung" (per ruang, supaya angkanya
 * bisa diperiksa ulang), dan "Per Bulan". Gaya visual sama dengan laporan RL lain.
 */

const TEAL = "FF0F766E";
const ZEBRA = "FFF6F8FA";
const BORDER = "FFD7DEE5";
const INK = "FF1E293B";
const MUTED = "FF475569";
const SUBTLE = "FF64748B";
const WARN = "FFB45309";
const TOTAL_BG = "FFE8EEF0";

export type IndikatorDokMeta = { generatedAt: Date; by: string };

type Kolom = { header: string; lebar: number; kiri?: boolean; teks?: boolean; desimal?: boolean };
type Baris = { sel: (string | number | null)[]; total?: boolean };

const garis = () => {
  const s = { style: "thin" as const, color: { argb: BORDER } };
  return { top: s, bottom: s, left: s, right: s };
};
const isi = (argb: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } });

function tulisSheet(wb: ExcelJS.Workbook, r: IndikatorResult, meta: IndikatorDokMeta, nama: string, kolom: Kolom[], baris: Baris[], catatan?: string) {
  const ws = wb.addWorksheet(nama, { pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 } });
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
  const tinggiTeks = (t: string) => 14 * Math.max(1, Math.ceil(t.length / (lebar * 1.05)));
  teks(judulIndikator(r), { size: 13, bold: true, color: { argb: TEAL } }, 22);
  teks(subjudulIndikator(r), { size: 10, color: { argb: SUBTLE } });
  for (const line of metaIndikator(r, { oleh: meta.by, waktu: meta.generatedAt })) {
    const awas = line.startsWith("PERHATIAN");
    teks(line, { size: 9.5, bold: awas, color: { argb: awas ? WARN : MUTED } }, tinggiTeks(line));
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
  ws.getRow(kepala).height = 30;

  baris.forEach((b, ri) => {
    const er = ws.getRow(kepala + 1 + ri);
    b.sel.forEach((v, i) => {
      const k = kolom[i];
      const c = er.getCell(i + 1);
      c.value = v ?? "-";
      // Tanpa pemisah ribuan: kolom angka SIRS membaca "1.470" sebagai 1,47.
      if (k.teks) c.numFmt = "@";
      else if (typeof v === "number") c.numFmt = k.desimal ? "0.00" : Number.isInteger(v) ? "0" : "0.0";
      c.font = { name: "Calibri", size: 9, bold: !!b.total, color: { argb: v == null ? SUBTLE : INK } };
      c.alignment = { vertical: "middle", wrapText: !!k.kiri, horizontal: k.kiri ? "left" : k.teks ? "center" : "right" };
      c.border = garis();
      if (b.total) c.fill = isi(TOTAL_BG);
      else if (ri % 2 === 1) c.fill = isi(ZEBRA);
    });
  });
  if (catatan) {
    row = kepala + baris.length + 2;
    teks(catatan, { size: 9, color: { argb: SUBTLE } }, tinggiTeks(catatan));
  }
}

export async function buildIndikatorExcel(r: IndikatorResult, meta: IndikatorDokMeta): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "AuditTrail RS BOLTIM";
  wb.created = meta.generatedAt;

  const kolomNilai: Kolom[] = daftarIndikator(r.satuan).map((i) => ({ header: i.singkatan, lebar: 11, desimal: true }));
  const kolomDasar: Kolom[] = KOLOM_DASAR.map((k) => ({ header: k.header, lebar: 11 }));
  const selDasar = (d: Dasar) => KOLOM_DASAR.map((k) => k.isi(d));
  const kunjungan: Kolom[] = r.jenis === "rl12" ? [{ header: "Rata-rata kunjungan per hari", lebar: 15, desimal: true }] : [];
  const selKunjungan = (n: number | null) => (r.jenis === "rl12" ? [bulat2(n)] : []);
  const nilai = (n: IndikatorResult["rataRata"]) => nilaiUrut(n).map(bulat2);

  if (r.jenis === "rl12") {
    tulisSheet(
      wb,
      r,
      meta,
      "RL 1.2",
      [{ header: r.satuan === "tahun" ? "Tahun" : "Bulan", lebar: 18, teks: true }, ...kolomNilai.map((k) => (k.header === "ALOS" ? { ...k, header: "LOS" } : k)), ...kunjungan],
      r.formulirRl12.map((t) => ({ sel: [labelPeriode(t.kunci), ...nilai(t.nilai), ...selKunjungan(t.kunjunganPerHari)] })),
      RUMUS,
    );
  } else {
    tulisSheet(
      wb,
      r,
      meta,
      "RL 3.1",
      [{ header: "No", lebar: 7, teks: true }, { header: "Kelompok Ruang", lebar: 26, kiri: true }, ...kolomNilai],
      [
        ...r.kelompok.map((k): Baris => ({ sel: [k.kode, k.nama, ...nilai(k.nilai)] })),
        { sel: [KODE_RATA, "Rata-rata", ...nilai(r.rataRata)], total: true },
      ],
      `${RUMUS} Rata-rata = jumlah nilai yang terisi ÷ banyaknya yang terisi. Angka seluruh rumah sakit ada di sheet Dasar Hitung.`,
    );
  }

  tulisSheet(
    wb,
    r,
    meta,
    "Dasar Hitung",
    [{ header: "Ruang", lebar: 32, kiri: true }, { header: "Kelompok", lebar: 16, kiri: true }, { header: "Sumber TT", lebar: 15, kiri: true }, ...kolomDasar, ...kolomNilai],
    [
      ...r.ruangan.map((x): Baris => ({ sel: [x.nama, KELOMPOK_BY_ID.get(x.kelompok)!.nama, LABEL_SUMBER_TT[x.sumberTt], ...selDasar(x.dasar), ...nilai(x.nilai)] })),
      { sel: ["Seluruh rumah sakit", "", "", ...selDasar(r.total.dasar), ...nilai(r.total.nilai)], total: true },
    ],
    "Baris Seluruh rumah sakit dihitung dari jumlah dasarnya, bukan rata-rata per ruang.",
  );

  tulisSheet(
    wb,
    r,
    meta,
    "Per Bulan",
    [{ header: "Bulan", lebar: 18, kiri: true }, ...kolomDasar, ...kolomNilai, ...kunjungan],
    r.tren.map((t) => ({ sel: [labelPeriode(t.kunci), ...selDasar(t.dasar), ...nilai(t.nilai), ...selKunjungan(t.kunjunganPerHari)] })),
  );
  return Buffer.from(await wb.xlsx.writeBuffer());
}
