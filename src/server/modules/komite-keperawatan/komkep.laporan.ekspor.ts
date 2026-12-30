import "server-only";
import { z } from "zod";
import { tanggalHariIniWita } from "@/lib/format";
import type { SessionUser } from "@/server/auth/session";
import { writeAudit } from "@/server/lib/audit";
import { ForbiddenError } from "@/server/lib/errors";
import { buildMultiSheetWorkbook, reportSheet, stampWita, type ExcelColumn } from "@/server/lib/excel";
import { buildReportPdf, loadInstansiLogo, type PdfTableSpec } from "@/server/lib/pdf";
import { aksesLaporan } from "./komkep.jaga";
import { bacaLaporan } from "./komkep.laporan.service";
import { catatanLaporan, JUDUL_LAPORAN, namaBerkasLaporan, tabelLaporan, teksPosisi, teksSaringan, teksSel, type KolomDok, type Sel, type TabelDok } from "./komkep.laporan.dokumen";
import type { Laporan } from "./komkep.laporan";
import { bacaPenandatangan } from "./komkep.pengaturan";
import type { IsianPenandatangan } from "./komkep.penandatangan";
import { tanggalPanjang } from "./komkep.teks";

/** Laporan tahunan sebagai Excel atau PDF. Isi keduanya dari `tabelLaporan`. */

const INSTANSI = "UPTD RSUD Bolaang Mongondow Timur";
const TEMPAT_TTD = "Sumber Rejo";

const satu = z.enum(["0", "1"]).transform((s) => s === "1");
/** Tahun, profesi, dan unit diurai `bacaLaporan`: yang tidak dikenal jatuh ke bawaannya, sama dengan halamannya. */
export const skemaEkspor = z.object({
  format: z.enum(["xlsx", "pdf"], { error: "Pilih Excel atau PDF." }),
  nama: satu.default(false),
  /** Pemegang izin disiplin boleh meninggalkan bagian itu, mis. untuk diserahkan ke luar. */
  disiplin: satu.default(true),
});

type Bahan = { laporan: Laporan; tabel: TabelDok[]; jejak: string; dibuat: Date };

/* ------------------------------------------------------------------- Excel */

const FORMAT: Record<NonNullable<KolomDok["jenis"]>, string> = { angka: "#,##0", persen: "0.0%", tanggal: "dd/mm/yyyy" };
const nilaiExcel = (sel: Sel) => (sel !== null && typeof sel === "object" ? new Date(`${sel.iso}T00:00:00Z`) : sel);

const keKolom = (k: KolomDok, i: number): ExcelColumn<Sel[]> => ({
  header: k.judul,
  // Lebar PDF dalam pt; satu huruf Calibri 10 kira-kira 4,6 pt.
  width: Math.max(10, Math.round(k.lebar / 4.6)),
  value: (baris) => nilaiExcel(baris[i]),
  numFmt: k.jenis && FORMAT[k.jenis],
  align: k.jenis === "tanggal" ? "center" : k.jenis ? "right" : "left",
  wrap: !k.jenis,
});

const susunExcel = ({ laporan: l, tabel, jejak, dibuat }: Bahan): Promise<Buffer> =>
  buildMultiSheetWorkbook(
    dibuat,
    tabel.map((t, i) =>
      reportSheet<Sel[]>({
        sheetName: t.lembar,
        title: t.judul,
        subtitle: `${JUDUL_LAPORAN} ${l.tahun}, ${INSTANSI}`,
        metaLines: [teksPosisi(l), `Saringan: ${teksSaringan(l)}`, ...(i === 0 ? [...catatanLaporan(l), jejak] : []), ...(t.catatan ? [t.catatan] : [])],
        columns: t.kolom.map(keKolom),
        rows: t.baris,
        totals: t.jumlah?.map((s) => (s !== null && typeof s === "object" ? s.iso : s)),
        generatedAt: dibuat,
        emptyText: t.kosong,
      }),
    ),
  );

/* --------------------------------------------------------------------- PDF */

const kePdf = (t: TabelDok): PdfTableSpec => ({
  caption: t.judul,
  columns: t.kolom.map((k) => ({ header: k.judul, width: k.lebar, align: k.jenis === "tanggal" ? "center" : k.jenis ? "right" : "left", maxLines: 8 })),
  rows: t.baris.map((b) => b.map((s, i) => teksSel(s, t.kolom[i].jenis))),
  totals: t.baris.length > 0 ? t.jumlah?.map((s, i) => teksSel(s, t.kolom[i].jenis)) : undefined,
  emptyText: t.kosong,
  note: t.catatan,
  keepTogether: true,
});

const susunPdf = ({ laporan: l, tabel, jejak, dibuat }: Bahan, ttd: IsianPenandatangan): Promise<Buffer> => {
  const logo = loadInstansiLogo();
  return buildReportPdf({
    title: `${JUDUL_LAPORAN} ${l.tahun}`,
    subtitle: INSTANSI,
    metaLines: [teksPosisi(l), `Saringan: ${teksSaringan(l)}.`, ...catatanLaporan(l), jejak],
    tables: tabel.map(kePdf),
    footerNote: `${JUDUL_LAPORAN} ${l.tahun}`,
    generatedAt: dibuat,
    orientation: "portrait",
    logo: logo && { bytes: logo },
    signature: {
      place: TEMPAT_TTD,
      date: tanggalPanjang(tanggalHariIniWita(dibuat)),
      columns: [
        { caption: "Mengetahui,\nDirektur", name: ttd.direkturNama, nip: ttd.direkturNip },
        { caption: "Dibuat oleh,\nKetua Komite Keperawatan", name: ttd.ketuaNama, nip: ttd.ketuaNip },
      ],
    },
  });
};

/* ------------------------------------------------------------------ gabung */

/**
 * Berkas + jejak `audit_log` (siapa, tahun, dan bagian yang ikut; tanpa isinya).
 * FAIL-CLOSED: bila jejaknya gagal ditulis, berkas tidak diserahkan.
 */
export async function eksporLaporan(cari: URLSearchParams, user: SessionUser, ip: string | null): Promise<{ isi: Uint8Array; nama: string }> {
  const { format, nama, disiplin } = skemaEkspor.parse(Object.fromEntries(["format", "nama", "disiplin"].flatMap((k) => (cari.has(k) ? [[k, cari.get(k)]] : []))));
  const akses = await aksesLaporan(user, "print");
  // Ditolak, bukan diam-diam dihilangkan: pengunduhnya mengira namanya ikut.
  if (nama && !akses.tenaga) throw new ForbiddenError("Lampiran nama memerlukan izin mencetak data tenaga");

  const { laporan, nama: lampiran } = await bacaLaporan(cari, { ...akses, disiplin: akses.disiplin && disiplin }, { nama });
  const dibuat = new Date();
  const bahan: Bahan = { laporan, tabel: tabelLaporan(laporan, lampiran), jejak: `Diunduh oleh ${user.name}, ${stampWita(dibuat)}`, dibuat };
  const isi = format === "xlsx" ? await susunExcel(bahan) : await susunPdf(bahan, (await bacaPenandatangan()).isian);
  await writeAudit(
    {
      actorId: user.id,
      actorName: user.name,
      action: "komkep.laporan_ekspor",
      targetId: String(laporan.tahun),
      metadata: { format, profesi: laporan.saring.profesi || "semua", unit: laporan.saring.unit || "semua", nama, disiplin: laporan.disiplin !== undefined, kegiatan: laporan.rapat !== undefined, ukuran: isi.length },
      ip,
    },
    { strict: true },
  );
  return { isi: new Uint8Array(isi), nama: namaBerkasLaporan(laporan.tahun, format) };
}
