import "server-only";
import { buildReportPdf, loadInstansiLogo, type PdfColumnDef, type PdfTableSpec } from "@/server/lib/pdf";
import { daftarIndikator, INFO_LAPORAN, KELOMPOK_BY_ID, KODE_RATA } from "./indikator.constants";
import { angkaId, judulIndikator, KOLOM_DASAR, labelPeriode, metaIndikator, nilaiUrut, RUMUS, subjudulIndikator, teksNilai } from "./indikator.dokumen";
import type { IndikatorDokMeta } from "./indikator.excel";
import type { Dasar, IndikatorResult, NilaiIndikator } from "./indikator.types";

/** PDF RL 1.2 / RL 3.1 (A4 lanskap, lebar terpakai ±770 pt): formulir, lalu dasar hitung per ruang dan per bulan. */

const num = (header: string, width: number): PdfColumnDef => ({ header, width, align: "right", maxLines: 1 });
const nilai = (n: NilaiIndikator) => nilaiUrut(n).map(teksNilai);
const selDasar = (d: Dasar) => KOLOM_DASAR.map((k) => angkaId(k.isi(d)));

export async function buildIndikatorPdf(r: IndikatorResult, meta: IndikatorDokMeta): Promise<Buffer> {
  const info = daftarIndikator(r.satuan);
  const rl12 = r.jenis === "rl12";

  const formulir: PdfTableSpec = rl12
    ? {
        caption: "Indikator Pelayanan Rumah Sakit",
        columns: [
          { header: r.satuan === "tahun" ? "Tahun" : "Bulan", width: 130, align: "center", maxLines: 1 },
          ...info.map((i) => num(i.key === "alos" ? "LOS" : i.singkatan, 85)),
          { header: "Kunjungan per hari", width: 130, align: "right", maxLines: 2 },
        ],
        rows: r.formulirRl12.map((t) => [labelPeriode(t.kunci), ...nilai(t.nilai), teksNilai(t.kunjunganPerHari)]),
        note: RUMUS,
      }
    : {
        caption: "Indikator Pelayanan per Kelompok Ruang",
        columns: [{ header: "No", width: 40, align: "center", maxLines: 1 }, { header: "Kelompok Ruang", width: 190, maxLines: 1 }, ...info.map((i) => num(i.singkatan, 90))],
        rows: r.kelompok.map((k) => [k.kode, k.nama, ...nilai(k.nilai)]),
        totals: [KODE_RATA, "Rata-rata", ...nilai(r.rataRata)],
        note: `${RUMUS} Rata-rata = jumlah nilai yang terisi ÷ banyaknya yang terisi. Tanda "-" = tidak bisa dihitung (tidak ada pasien keluar atau tempat tidur).`,
      };

  const kolomDasar = KOLOM_DASAR.map((k): PdfColumnDef => ({ header: k.header, width: 50, align: "right", maxLines: 2 }));
  const kolomNilai = info.map((i) => num(i.singkatan, 40));
  const dasar: PdfTableSpec = {
    caption: `Dasar Hitung per Ruang — ${r.judulPeriode}`,
    columns: [{ header: "Ruang", width: 130, maxLines: 2 }, ...kolomDasar, ...kolomNilai],
    rows: r.ruangan.map((x) => [`${x.nama} (${KELOMPOK_BY_ID.get(x.kelompok)!.nama})`, ...selDasar(x.dasar), ...nilai(x.nilai)]),
    totals: ["Seluruh RS", ...selDasar(r.total.dasar), ...nilai(r.total.nilai)],
    note: "Baris Seluruh RS dihitung dari jumlah dasarnya, bukan rata-rata per ruang.",
  };
  const bulanan: PdfTableSpec = {
    caption: `Per Bulan — ${r.periode.from.slice(0, 4)}`,
    halamanBaru: true,
    columns: [{ header: "Bulan", width: 130, maxLines: 1 }, ...kolomDasar, ...kolomNilai],
    rows: r.tren.map((t) => [labelPeriode(t.kunci), ...selDasar(t.dasar), ...nilai(t.nilai)]),
  };

  const logo = loadInstansiLogo();
  return buildReportPdf({
    title: judulIndikator(r),
    subtitle: subjudulIndikator(r),
    metaLines: metaIndikator(r, { oleh: meta.by, waktu: meta.generatedAt }),
    tables: [formulir, dasar, bulanan],
    footerNote: `Sumber: SIMGOS (hanya dibaca) · ${INFO_LAPORAN[r.jenis].kode} indikator pelayanan · AuditTrail RS BOLTIM`,
    generatedAt: meta.generatedAt,
    orientation: "landscape",
    ...(logo ? { logo: { bytes: logo } } : {}),
  });
}
