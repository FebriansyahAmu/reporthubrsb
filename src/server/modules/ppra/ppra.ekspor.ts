import "server-only";
import type { SessionUser } from "@/server/auth/session";
import { writeAudit } from "@/server/lib/audit";
import { buildReportWorkbook, stampWita, type ExcelColumn } from "@/server/lib/excel";
import { instansiRl35 } from "@/server/modules/rl35/rl35.kategori";
import { AKSI_EKSPOR_PPRA, JUDUL_PPRA } from "./ppra.constants";
import { angkaId, catatanPpra, masihDirawat, namaBerkasPpra, saringanPpra, teksCek } from "./ppra.dokumen";
import type { PpraEkspor } from "./ppra.schema";
import { getPpraSemua } from "./ppra.service";
import type { BarisPpra, PpraResult } from "./ppra.types";

/** Tanggal Excel sungguhan tanpa jam, supaya bisa diurutkan, disaring, dan dikelompokkan per hari. */
const tanggal = (waktu: string | null) => (waktu ? new Date(`${waktu.slice(0, 10)}T00:00:00Z`) : null);
const FORMAT_TANGGAL = "dd/mm/yyyy";

/** Urutan dan judul kolom sama dengan "Format Tarikan data PPRA", ditambah Dosis dan Aturan Pakai. */
export const KOLOM_PPRA: ExcelColumn<BarisPpra>[] = [
  { header: "No", width: 6, value: (_b, i) => i + 1, align: "center" },
  { header: "Tanggal Resep", width: 13, value: (b) => tanggal(b.tanggal), align: "center", numFmt: FORMAT_TANGGAL },
  { header: "Nama Obat", width: 34, value: (b) => b.obat, wrap: true },
  { header: "Dosis", width: 14, value: (b) => b.dosis || "Tidak ditulis", wrap: true, text: true },
  { header: "Aturan Pakai", width: 26, value: (b) => b.aturanPakai, wrap: true, text: true },
  { header: "Nama Pasien", width: 28, value: (b) => b.pasien, wrap: true },
  { header: "No RM", width: 11, value: (b) => b.norm, align: "center", text: true },
  { header: "DPJP", width: 30, value: (b) => b.dpjp, wrap: true },
  { header: "Tindakan", width: 32, value: (b) => b.tindakan.join("; "), wrap: true },
  { header: "Diagnosa", width: 42, value: (b) => b.diagnosa.join("; "), wrap: true },
  { header: "Tanggal Masuk RS", width: 13, value: (b) => tanggal(b.masuk), align: "center", numFmt: FORMAT_TANGGAL },
  { header: "Tanggal Keluar RS", width: 14, value: (b) => (masihDirawat(b) ? "Masih dirawat" : tanggal(b.keluar)), align: "center", numFmt: FORMAT_TANGGAL },
  { header: "LOS", width: 7, value: (b) => b.los, align: "center", numFmt: "0" },
];

export async function buildPpraExcel(r: PpraResult, saringan: string, meta: { generatedAt: Date; by: string; instansi: string }): Promise<Buffer> {
  const cek = teksCek(r);
  return buildReportWorkbook<BarisPpra>({
    sheetName: "Data PPRA",
    title: JUDUL_PPRA.toUpperCase(),
    subtitle: meta.instansi,
    metaLines: [
      `Periode resep: ${r.judulPeriode} · ${saringan} · ${angkaId(r.ringkas.item)} item, ${angkaId(r.ringkas.resep)} resep, ${angkaId(r.ringkas.pasien)} pasien`,
      ...(cek ? [`PERHATIAN: obat mirip antibiotik yang belum ditentukan, tidak dihitung: ${cek}.`] : []),
      ...catatanPpra(r),
      `Dibuat oleh ${meta.by}, ${stampWita(meta.generatedAt)} · Sumber: SIMGOS (hanya dibaca)`,
    ],
    columns: KOLOM_PPRA,
    rows: r.baris,
    generatedAt: meta.generatedAt,
    emptyText: "Tidak ada resep antibiotik untuk periode dan saringan ini.",
  });
}

/**
 * Berkas Excel + jejak `audit_log` (siapa, periode, jumlah baris; tanpa data pasien).
 * FAIL-CLOSED: bila jejaknya gagal ditulis, berkas tidak diserahkan.
 */
export async function eksporPpra(input: PpraEkspor, user: SessionUser, ip: string | null): Promise<{ bytes: Uint8Array; nama: string }> {
  const [result, instansi] = await Promise.all([getPpraSemua(input), instansiRl35().catch(() => null)]);
  const bytes = await buildPpraExcel(result, saringanPpra(input), {
    generatedAt: new Date(),
    by: user.name,
    instansi: instansi?.nama || "RSUD Bolaang Mongondow Timur",
  });
  const { from, to, layanan, obat, cari } = input;
  await writeAudit(
    {
      actorId: user.id,
      actorName: user.name,
      action: AKSI_EKSPOR_PPRA,
      targetId: `${from}..${to}`,
      metadata: { layanan, obat: obat || "semua", cariPasien: cari !== "", baris: result.baris.length, ukuran: bytes.length },
      ip,
    },
    { strict: true },
  );
  return { bytes: new Uint8Array(bytes), nama: namaBerkasPpra(result) };
}
