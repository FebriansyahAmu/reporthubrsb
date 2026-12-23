import { unduhIndikator } from "@/server/modules/indikator-ranap/indikator.route";

export const runtime = "nodejs";

/** GET /api/laporan/rl12/export?tahun[&bulan][&hp=sensus|juknis][&format=xlsx|pdf] — unduh RL 1.2. */
export const GET = unduhIndikator("rl12");
