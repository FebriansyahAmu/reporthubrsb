import { lihatIndikator } from "@/server/modules/indikator-ranap/indikator.route";

export const runtime = "nodejs";

/**
 * GET /api/laporan/rl31?tahun[&bulan][&hp=sensus|juknis]
 * RL 3.1 indikator pelayanan rawat inap (SIRS 6, per kelompok ruang).
 * Read-only SIMGOS + jumlah tempat tidur dari DB aplikasi. Data agregat tanpa identitas pasien.
 */
export const GET = lihatIndikator("rl31");
