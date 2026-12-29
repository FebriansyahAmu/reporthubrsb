import { withPermission } from "@/server/rbac/guard";
import { ok } from "@/server/lib/http";
import { getLokasiInput } from "@/server/modules/audit-rme/petugas.service";

export const runtime = "nodejs";

/** GET /api/audit-rme/petugas/lokasi — pilihan lokasi input: ruangan aktif + jumlah petugas yang ditugaskan (read-only). */
export const GET = withPermission("audit-rme", "view", async () => ok(await getLokasiInput()));
