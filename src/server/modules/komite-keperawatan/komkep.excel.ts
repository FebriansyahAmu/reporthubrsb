import "server-only";
import ExcelJS from "exceljs";
import { IMPOR_MAKS_BARIS, KEPEGAWAIAN, PENDIDIKAN, PROFESI, STATUS_KERJA, TAHAP_PROSES } from "./komkep.constants";
import { KOLOM_IMPOR, NAMA_CONTOH, type BarisMentah, type KunciImpor } from "./komkep.impor";

/** Nilai sel → teks bersih (tanggal → YYYY-MM-DD, rumus → hasilnya). */
function teksSel(v: ExcelJS.CellValue): string {
  if (v == null) return "";
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? "" : v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    if ("richText" in v) return v.richText.map((t) => t.text).join("").trim();
    if ("text" in v) return String(v.text ?? "").trim();
    if ("result" in v) return teksSel(v.result as ExcelJS.CellValue);
    return "";
  }
  // NIP yang tersimpan sebagai angka sudah kehilangan digit terakhir → jangan diam-diam dipakai.
  if (typeof v === "number" && !Number.isSafeInteger(v) && Number.isInteger(v)) return "";
  return String(v).trim();
}

const normal = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const KOLOM = new Map<string, KunciImpor>(
  KOLOM_IMPOR.flatMap((k) => [k.judul, ...k.alias].map((j): [string, KunciImpor] => [normal(j), k.kunci])),
);

export type BacaImpor = { baris: BarisMentah[] } | { galat: string };

/** Baca lembar pertama: judul kolom di salah satu dari 10 baris teratas, data di bawahnya. */
export async function bacaImpor(buf: Buffer): Promise<BacaImpor> {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
  } catch {
    return { galat: "Berkas tidak dapat dibaca. Simpan sebagai .xlsx lalu unggah lagi." };
  }
  const ws = wb.worksheets[0];
  if (!ws) return { galat: "Berkas tidak berisi lembar." };

  let judul = 0;
  let peta = new Map<number, KunciImpor>();
  for (let r = 1; r <= Math.min(10, ws.rowCount) && !judul; r++) {
    const m = new Map<number, KunciImpor>();
    ws.getRow(r).eachCell((sel, kol) => {
      const k = KOLOM.get(normal(teksSel(sel.value)));
      if (k && ![...m.values()].includes(k)) m.set(kol, k);
    });
    if ([...m.values()].includes("nama")) [judul, peta] = [r, m];
  }
  const ada = new Set(peta.values());
  const kurang = KOLOM_IMPOR.filter((k) => "wajib" in k && !ada.has(k.kunci)).map((k) => k.judul);
  if (!judul || kurang.length > 0) {
    return { galat: `Kolom ${(judul ? kurang : ["Nama", "Profesi"]).join(" dan ")} tidak ditemukan. Pakai template yang disediakan.` };
  }
  if (ws.rowCount - judul > IMPOR_MAKS_BARIS * 2) return { galat: `Terlalu banyak baris. Paling banyak ${IMPOR_MAKS_BARIS} orang per berkas.` };

  const baris: BarisMentah[] = [];
  for (let r = judul + 1; r <= ws.rowCount; r++) {
    const b: BarisMentah = { baris: r };
    let berisi = false;
    for (const [kol, k] of peta) {
      const sel = ws.getRow(r).getCell(kol);
      const t = teksSel(sel.value);
      if (k === "nip" && !t && typeof sel.value === "number") return { galat: `NIP di baris ${r} tersimpan sebagai angka sehingga digit terakhirnya hilang. Ubah format kolom NIP menjadi Teks lalu isi ulang.` };
      if (t) berisi = true;
      b[k] = t;
    }
    // Baris contoh template tidak pernah ikut terimpor.
    if (berisi && b.nama !== NAMA_CONTOH) baris.push(b);
  }
  if (baris.length === 0) return { galat: "Belum ada baris data di bawah judul kolom." };
  if (baris.length > IMPOR_MAKS_BARIS) return { galat: `Berkas berisi ${baris.length} baris. Paling banyak ${IMPOR_MAKS_BARIS} orang per berkas.` };
  return { baris };
}

const INDUK = "FF0F3B5C";
const tebal = (baris: ExcelJS.Row) =>
  baris.eachCell((sel) => {
    sel.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    sel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: INDUK } };
    sel.alignment = { vertical: "middle", wrapText: true };
  });

/** Template kosong: lembar isian (satu baris contoh) + lembar pilihan yang diterima. */
export async function templateImpor(unit: readonly string[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "AuditTrail RS BOLTIM";
  const ws = wb.addWorksheet("Tenaga", { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = KOLOM_IMPOR.map((k) => ({
    header: k.judul,
    key: k.kunci,
    width: Math.max(14, k.judul.length + 4, Math.min(k.contoh.length + 2, 34)),
    // Teks, supaya NIP 18 angka tidak berubah dan tanggal tidak ditafsir ulang Excel.
    style: { numFmt: "@" },
  }));
  ws.getRow(1).height = 24;
  tebal(ws.getRow(1));
  ws.addRow(KOLOM_IMPOR.map((k) => k.contoh)).eachCell((sel) => {
    sel.font = { name: "Calibri", size: 10, italic: true, color: { argb: "FF64748B" } };
  });

  const pilihan = [
    ["Profesi", Object.values(PROFESI)],
    ["Pendidikan", Object.values(PENDIDIKAN)],
    ["Kepegawaian", Object.values(KEPEGAWAIAN)],
    ["Unit", unit],
    ["Status Kerja", Object.values(STATUS_KERJA)],
    ["Tahap Pengurusan", Object.values(TAHAP_PROSES)],
  ] as const;
  const ref = wb.addWorksheet("Pilihan", { views: [{ state: "frozen", ySplit: 1 }] });
  ref.columns = pilihan.map(([header, isi]) => ({ header, width: Math.max(header.length, ...isi.map((x) => x.length)) + 3 }));
  tebal(ref.getRow(1));
  for (let i = 0; i < Math.max(...pilihan.map(([, isi]) => isi.length)); i++) ref.addRow(pilihan.map(([, isi]) => isi[i] ?? ""));
  return Buffer.from(await wb.xlsx.writeBuffer());
}
