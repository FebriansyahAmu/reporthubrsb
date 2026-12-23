import { unduhIndikator } from "@/server/modules/indikator-ranap/indikator.route";

export const runtime = "nodejs";

/** GET /api/laporan/rl31/export?tahun[&bulan][&hp=sensus|juknis][&format=xlsx|pdf] — unduh RL 3.1. */
export const GET = unduhIndikator("rl31");
