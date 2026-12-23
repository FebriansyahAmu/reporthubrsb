import { lihatIndikator } from "@/server/modules/indikator-ranap/indikator.route";

export const runtime = "nodejs";

/**
 * GET /api/laporan/rl12?tahun[&bulan][&hp=sensus|juknis]
 * RL 1.2 indikator pelayanan rawat inap (tahunan, tiga tahun terakhir + rata-rata kunjungan per hari).
 * Read-only SIMGOS + jumlah tempat tidur dari DB aplikasi. Data agregat tanpa identitas pasien.
 */
export const GET = lihatIndikator("rl12");
