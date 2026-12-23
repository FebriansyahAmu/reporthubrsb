import "server-only";
import { tanggalHariIniWita } from "@/lib/format";
import {
  queryDpjpGlobal,
  queryDpjpStats,
  queryHariBuka,
  queryPengunjungRows,
  queryPengunjungSummary,
  queryRuanganOptions,
} from "./pengunjung.dal";
import { bagi, mapDpjp, num } from "./pengunjung.dpjp";
import { rataHarian } from "./pengunjung.harian";
import { mapPengunjung, readSummary } from "./pengunjung.mapper";
import type { PengunjungQuery } from "./pengunjung.schema";
import type {
  CaraBayar,
  DpjpResult,
  JenisLayanan,
  PengunjungFilter,
  PengunjungItem,
  PengunjungResult,
  PengunjungSummary,
  RuanganOption,
} from "./pengunjung.types";

/** Batas baris export (tanpa paginasi) agar aman. */
const EXPORT_CAP = 10000;

function toFilter(input: PengunjungQuery, page: number, pageSize: number): PengunjungFilter {
  return {
    from: input.from,
    to: input.to,
    jenis: input.jenis as JenisLayanan,
    ruangan: input.ruangan,
    caraBayar: input.caraBayar as CaraBayar,
    tindak: input.tindak,
    page,
    pageSize,
  };
}

/** Ringkasan seluruh baris cocok filter + rata-rata per hari; dipakai layar dan export. */
async function bacaRingkasan(f: PengunjungFilter): Promise<PengunjungSummary> {
  const [row, hariBuka] = await Promise.all([queryPengunjungSummary(f), f.jenis === 1 ? queryHariBuka(f) : 0]);
  return readSummary(row, f.jenis, (total) =>
    rataHarian({ total, jenis: f.jenis, from: f.from, to: f.to, hariBuka, hariIni: tanggalHariIniWita() }),
  );
}

/**
 * "Laporan Pengunjung Per Pasien" — daftar kunjungan berpaginasi + ringkasan.
 * Read-only SIMGOS (port dari SP `LaporanPengunjungPerpasien`).
 */
export async function getPengunjung(input: PengunjungQuery): Promise<PengunjungResult> {
  const filter = toFilter(input, input.page, input.pageSize);
  const [summary, rows] = await Promise.all([
    bacaRingkasan(filter),
    queryPengunjungRows(filter, filter.pageSize, (filter.page - 1) * filter.pageSize),
  ]);
  const data = rows.map((r) => mapPengunjung(r, filter.jenis));
  const totalPages = Math.max(1, Math.ceil(summary.total / filter.pageSize));
  return {
    data,
    meta: { page: filter.page, pageSize: filter.pageSize, total: summary.total, totalPages },
    summary,
    jenis: filter.jenis,
    caraBayar: filter.caraBayar,
    tindak: filter.tindak,
    ruangan: filter.ruangan,
    periode: { from: filter.from, to: filter.to },
    updatedAt: new Date().toISOString(),
  };
}

export type PengunjungExport = {
  data: PengunjungItem[];
  summary: PengunjungSummary;
  filter: PengunjungFilter;
};

/** Seluruh baris cocok filter (cap {@link EXPORT_CAP}) + ringkasan, untuk export. */
export async function getPengunjungExport(input: PengunjungQuery): Promise<PengunjungExport> {
  const filter = toFilter(input, 1, EXPORT_CAP);
  const [summary, rows] = await Promise.all([
    bacaRingkasan(filter),
    queryPengunjungRows(filter, EXPORT_CAP, 0),
  ]);
  return {
    data: rows.map((r) => mapPengunjung(r, filter.jenis)),
    summary,
    filter,
  };
}

export async function getRuanganOptions(): Promise<RuanganOption[]> {
  return queryRuanganOptions();
}

/* ----------------------------------------------- Analisis per DPJP (tab baru) */

/**
 * Tab "Analisis per DPJP": rata-rata kunjungan per pasien & per hari praktik
 * untuk setiap dokter, atas filter aktif. Denominator global (pasien unik, hari
 * aktif) dihitung terpisah agar akurat. Read-only SIMGOS.
 */
export async function getDpjpAnalisis(input: PengunjungQuery): Promise<DpjpResult> {
  const filter = toFilter(input, 1, 1);
  const [rows, global] = await Promise.all([queryDpjpStats(filter), queryDpjpGlobal(filter)]);

  const totalKunjungan = num(global.kunjungan);
  const totalPasien = num(global.pasien);
  const totalDpjp = num(global.dpjp);
  const data = rows.map((r) => mapDpjp(r, totalKunjungan));
  const terbanyak = data.length > 0 ? { dokter: data[0].dokter, kunjungan: data[0].kunjungan } : null;

  return {
    data,
    summary: {
      totalDpjp,
      totalKunjungan,
      totalPasien,
      hariAktif: num(global.hari),
      rataKunjunganPerDpjp: bagi(totalKunjungan, totalDpjp),
      rataPerPasien: bagi(totalKunjungan, totalPasien),
      terbanyak,
    },
    jenis: filter.jenis,
    caraBayar: filter.caraBayar,
    tindak: filter.tindak,
    ruangan: filter.ruangan,
    periode: { from: filter.from, to: filter.to },
    updatedAt: new Date().toISOString(),
  };
}
