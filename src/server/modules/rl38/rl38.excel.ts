import "server-only";
import ExcelJS from "exceljs";
import { barisFormulir, JUDUL_RL38, labelBarisTindakan, metaRl38, subjudulRl38, teksRata } from "./rl38.dokumen";
import { barisSirs, selRata } from "./rl38.hitung";
import type { Rl38Result } from "./rl38.types";

/**
 * Workbook Excel RL 3.8 — sheet "RL 3.8" (urutan formulir juknis: bab, grup,
 * butir; kolom Jumlah L/P & Nilai Rata-Rata L/P), "Input SIRS" (satu angka per
 * kolom, seperti form SIRS 6), dan "Per Tindakan" (tindakan SIMGOS → baris RL). Gaya visual sama dengan RL 3.2/3.5.
 */

const TEAL = "FF0F766E";
const TEAL_DK = "FF0B5A54";
const ZEBRA = "FFF6F8FA";
const BORDER = "FFD7DEE5";
const INK = "FF1E293B";
const MUTED = "FF475569";
const SUBTLE = "FF64748B";
const WARN = "FFB45309";
const GRUP_BG = "FFE8EEF0";

/** `hanyaTerisi`: baris formulir yang bernilai 0 tidak ikut ditulis. `gabung`: baris 1.6 satu angka. */
export type Rl38ExcelMeta = { generatedAt: Date; by: string; hanyaTerisi: boolean; gabung: boolean };

type Sel = string | number;
/** `polos`: tanpa pemisah ribuan, karena kolom angka SIRS membaca "1.470" sebagai 1,47. */
type Kolom = { header: string; lebar: number; teks?: boolean; kiri?: boolean; grup?: string; desimal?: boolean; polos?: boolean };
type Baris = { sel: Sel[]; gaya: "biasa" | "grup" | "bab" | "total" };

const borderAll = (argb: string) => {
  const s = { style: "thin" as const, color: { argb } };
  return { top: s, bottom: s, left: s, right: s };
};
const isi = (argb: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } });

function tulisSheet(wb: ExcelJS.Workbook, r: Rl38Result, meta: Rl38ExcelMeta, opts: { nama: string; kolom: Kolom[]; baris: Baris[]; beku: number }) {
  const LAST = opts.kolom.length;
  const ws = wb.addWorksheet(opts.nama, {
    pageSetup: { orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 },
  });
  opts.kolom.forEach((k, i) => (ws.getColumn(i + 1).width = k.lebar));
  const lebarTotal = opts.kolom.reduce((s, k) => s + k.lebar, 0);

  let row = 1;
  const barisTeks = (teks: string, font: Partial<ExcelJS.Font>, tinggi?: number) => {
    ws.mergeCells(row, 1, row, LAST);
    const c = ws.getCell(row, 1);
    c.value = teks;
    c.font = { name: "Calibri", ...font };
    c.alignment = { wrapText: true, vertical: "top" };
    if (tinggi) ws.getRow(row).height = tinggi;
    row++;
  };
  barisTeks(JUDUL_RL38, { size: 13, bold: true, color: { argb: TEAL } }, 22);
  barisTeks(subjudulRl38(r), { size: 10, color: { argb: SUBTLE } });
  for (const [i, line] of metaRl38(r, { oleh: meta.by, waktu: meta.generatedAt, hanyaTerisi: meta.hanyaTerisi, gabung: meta.gabung }).entries()) {
    const awas = line.startsWith("PERHATIAN");
    barisTeks(
      line,
      { size: 9.5, italic: i === 0, bold: awas, color: { argb: awas ? WARN : MUTED } },
      14 * Math.max(1, Math.ceil(line.length / (lebarTotal * 1.05))),
    );
  }
  row++;

  const h1 = row;
  const h2 = row + 1;
  ws.views = [{ state: "frozen", xSplit: opts.beku, ySplit: h2 }];
  const header = (r1: number, c1: number, r2: number, c2: number, label: string, gelap = false) => {
    if (r1 !== r2 || c1 !== c2) ws.mergeCells(r1, c1, r2, c2);
    const cell = ws.getCell(r1, c1);
    cell.value = label;
    cell.font = { name: "Calibri", size: 9, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = isi(gelap ? TEAL_DK : TEAL);
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = borderAll(TEAL);
  };
  for (let c = 0; c < LAST; c++) {
    const k = opts.kolom[c];
    if (!k.grup) {
      header(h1, c + 1, h2, c + 1, k.header);
      continue;
    }
    if (opts.kolom[c - 1]?.grup !== k.grup) {
      const n = opts.kolom.filter((x) => x.grup === k.grup).length;
      header(h1, c + 1, h1, c + n, k.grup);
    }
    header(h2, c + 1, h2, c + 1, k.header, true);
  }
  ws.getRow(h1).height = 26;
  ws.getRow(h2).height = 16;

  let zebra = 0;
  opts.baris.forEach((b, ri) => {
    const er = ws.getRow(h2 + 1 + ri);
    const kepala = b.gaya === "bab" || b.gaya === "grup";
    const belang = b.gaya === "biasa" && zebra++ % 2 === 1;
    if (kepala) zebra = 0;
    b.sel.forEach((v, i) => {
      const k = opts.kolom[i];
      const cell = er.getCell(i + 1);
      cell.value = v;
      if (k.teks) cell.numFmt = "@";
      else if (typeof v === "number") cell.numFmt = (k.polos ? "0" : "#,##0") + (k.desimal ? ".00" : "");
      const redup = b.gaya === "biasa" && (v === 0 || v === "-" || (k.desimal && /^(bukan|belum) /.test(String(v))));
      cell.font = { name: "Calibri", size: 9, bold: b.gaya !== "biasa", color: { argb: redup ? SUBTLE : INK } };
      cell.alignment = { vertical: "middle", wrapText: k.kiri || k.desimal, horizontal: k.kiri ? "left" : typeof v === "number" || v === "-" || k.desimal ? "right" : "center" };
      cell.border = borderAll(BORDER);
      if (kepala || b.gaya === "total") cell.fill = isi(GRUP_BG);
      else if (belang) cell.fill = isi(ZEBRA);
    });
    // Teks panjang dibungkus Excel hanya bila tinggi barisnya cukup.
    const baris = Math.max(1, ...b.sel.map((v, i) => (opts.kolom[i].kiri ? Math.ceil(String(v).length / (opts.kolom[i].lebar * 1.1)) : String(v).split("\n").length)));
    if (baris > 1) er.height = 12.5 * baris;
  });
}

export async function buildRl38Excel(r: Rl38Result, meta: Rl38ExcelMeta): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "AuditTrail RS BOLTIM";
  wb.created = meta.generatedAt;

  const kosong = ["", "", "", ""];
  tulisSheet(wb, r, meta, {
    nama: "RL 3.8",
    beku: 2,
    kolom: [
      { header: "No", lebar: 7, teks: true },
      { header: "Jenis Pemeriksaan", lebar: 52, kiri: true },
      { grup: "Jumlah Pemeriksaan", header: "Laki-laki", lebar: 11 },
      { grup: "Jumlah Pemeriksaan", header: "Perempuan", lebar: 11 },
      { grup: "Nilai Rata-Rata Pemeriksaan", header: "Laki-laki", lebar: 24, desimal: true },
      { grup: "Nilai Rata-Rata Pemeriksaan", header: "Perempuan", lebar: 24, desimal: true },
    ],
    baris: barisFormulir(r, meta.hanyaTerisi).map((x): Baris => {
      if (x.jenis === "bab") return { sel: [x.label.slice(0, 1), x.label.slice(3).toUpperCase(), ...kosong], gaya: "bab" };
      if (x.jenis === "grup") return { sel: [x.kode, x.label, ...kosong], gaya: "grup" };
      // Rata-rata tunggal tetap angka agar bisa diolah; sisanya teks.
      const rata = (sisi: "lk" | "pr") => {
        const s = selRata(x.b, sisi, meta.gabung);
        return s.jenis === "angka" ? s.n : teksRata(x.b, sisi, "excel", meta.gabung);
      };
      return { sel: [x.b.kode, x.b.nama, x.b.nilai.lk, x.b.nilai.pr, rata("lk"), rata("pr")], gaya: "biasa" };
    }),
  });

  tulisSheet(wb, r, meta, {
    nama: "Input SIRS",
    beku: 2,
    kolom: [
      { header: "No", lebar: 7, teks: true },
      { header: "Jenis Pemeriksaan", lebar: 46, kiri: true },
      { grup: "Jumlah Pemeriksaan", header: "Laki-laki", lebar: 11, polos: true },
      { grup: "Jumlah Pemeriksaan", header: "Perempuan", lebar: 11, polos: true },
      { grup: "Rata-Rata Pemeriksaan", header: "Laki-laki", lebar: 11, desimal: true, polos: true },
      { grup: "Rata-Rata Pemeriksaan", header: "Perempuan", lebar: 11, desimal: true, polos: true },
      { header: "Catatan", lebar: 46, kiri: true },
    ],
    baris: barisSirs(r.baris, meta.gabung).map((b): Baris => ({ sel: [b.kode, b.nama, b.lk, b.pr, b.rataLk, b.rataPr, b.catatan ?? ""], gaya: "biasa" })),
  });

  tulisSheet(wb, r, meta, {
    nama: "Per Tindakan",
    beku: 2,
    kolom: [
      { header: "ID", lebar: 8, teks: true },
      { header: "Tindakan SIMGOS", lebar: 36, kiri: true },
      { header: "Baris RL 3.8", lebar: 46, kiri: true },
      { grup: "Dikerjakan di laboratorium", header: "Laki-laki", lebar: 11 },
      { grup: "Dikerjakan di laboratorium", header: "Perempuan", lebar: 11 },
      { grup: "Dikerjakan di laboratorium", header: "Jumlah", lebar: 11 },
      { header: "Belum ada hasil", lebar: 10 },
      { header: "Dicatat di luar lab (tidak dihitung)", lebar: 14 },
    ],
    baris: [
      ...r.tindakan.map(
        (t): Baris => ({
          sel: [String(t.id), t.nama, labelBarisTindakan(t), t.lk, t.pr, t.lk + t.pr, t.tanpaHasil, t.luarLab],
          gaya: "biasa",
        }),
      ),
      { sel: ["", "JUMLAH TINDAKAN", "", r.total.lk, r.total.pr, r.total.lk + r.total.pr, r.tanpaHasil, r.luarLab], gaya: "total" },
    ],
  });

  return Buffer.from(await wb.xlsx.writeBuffer());
}
