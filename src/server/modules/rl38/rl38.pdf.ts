import "server-only";
import { buildReportPdf, loadInstansiLogo, type PdfColumnDef, type PdfTableSpec } from "@/server/lib/pdf";
import { angkaId, barisFormulir, JUDUL_RL38, labelBarisTindakan, metaRl38, subjudulRl38, teksRata } from "./rl38.dokumen";
import type { Rl38Result } from "./rl38.types";

/** PDF RL 3.8 (A4 potret): formulir lengkap urut juknis, lalu rekap per tindakan SIMGOS. */

export type Rl38PdfMeta = { generatedAt: Date; by: string; gabung: boolean };

const nz = (n: number) => (n === 0 ? "-" : angkaId(n));
const num = (header: string, width: number, maxLines = 1): PdfColumnDef => ({ header, width, align: "right", maxLines });

export async function buildRl38Pdf(r: Rl38Result, meta: Rl38PdfMeta): Promise<Buffer> {
  const KEPALA = { fill: "#E8EEF0", bold: true };
  const isi = barisFormulir(r);
  // Lebar halaman potret A4 yang terpakai ±523 pt.
  const formulir: PdfTableSpec = {
    caption: "Rekapitulasi Kegiatan Pelayanan Laboratorium",
    columns: [
      { header: "No", width: 30, align: "center", maxLines: 1 },
      { header: "Jenis Pemeriksaan", width: 193, maxLines: 4 },
      num("Jumlah L", 50),
      num("Jumlah P", 50),
      num("Rata-rata L", 100, 14),
      num("Rata-rata P", 100, 14),
    ],
    rows: isi.map((x) => {
      if (x.jenis === "bab") return [x.label.slice(0, 1), x.label.slice(3).toUpperCase(), "", "", "", ""];
      if (x.jenis === "grup") return [x.kode, x.label, "", "", "", ""];
      const n = x.b.nilai;
      return [x.b.kode, x.b.nama, nz(n.lk), nz(n.pr), teksRata(x.b, "lk", "pdf", meta.gabung), teksRata(x.b, "pr", "pdf", meta.gabung)];
    }),
    styles: isi.map((x) => (x.jenis === "butir" ? [] : Array.from({ length: 6 }, () => KEPALA))),
    note:
      "L/P = laki-laki/perempuan. Rata-rata = jumlah angka hasil dibagi banyaknya hasil pada periode; tanda \"-\" berarti tidak ada " +
      "pemeriksaan, \"belum ada angka\" berarti hasilnya belum diisi dengan angka.",
  };

  const ABU = { color: "#64748B" };
  const perTindakan: PdfTableSpec = {
    caption: "Rekapitulasi per Tindakan SIMGOS",
    columns: [
      { header: "Tindakan", width: 150, maxLines: 2 },
      { header: "Baris RL 3.8", width: 163, maxLines: 5 },
      num("L", 42),
      num("P", 42),
      num("Jumlah", 46),
      num("Tanpa hasil", 40),
      num("Luar lab", 40),
    ],
    rows: r.tindakan.map((t) => [t.nama, labelBarisTindakan(t), nz(t.lk), nz(t.pr), nz(t.lk + t.pr), nz(t.tanpaHasil), nz(t.luarLab)]),
    styles: r.tindakan.map((t) =>
      t.status === "belum" ? [null, { color: "#B45309", bold: true }] : t.status === "tidakDilaporkan" ? [null, ABU] : [],
    ),
    totals: ["JUMLAH TINDAKAN", "", ...[r.total.lk, r.total.pr, r.total.lk + r.total.pr, r.tanpaHasil, r.luarLab].map(nz)],
    note: "Luar lab = dicatat di IGD/ruang perawatan, tidak masuk kolom jumlah. Satu tindakan panel mengisi beberapa baris RL 3.8.",
  };

  const logo = loadInstansiLogo();
  return buildReportPdf({
    title: JUDUL_RL38,
    subtitle: subjudulRl38(r),
    metaLines: metaRl38(r, { oleh: meta.by, waktu: meta.generatedAt, gabung: meta.gabung }),
    tables: [formulir, perTindakan],
    footerNote: "Sumber: SIMGOS (hanya dibaca) · RL 3.8 laboratorium · AuditTrail RS BOLTIM",
    generatedAt: meta.generatedAt,
    orientation: "portrait",
    ...(logo ? { logo: { bytes: logo } } : {}),
  });
}
