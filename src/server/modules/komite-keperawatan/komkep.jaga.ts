import "server-only";
import type { NextRequest } from "next/server";
import type { SessionUser } from "@/server/auth/session";
import { permintaanLintasSitus } from "@/server/lib/asal-sama";
import { ForbiddenError, TooManyRequestsError } from "@/server/lib/errors";
import { fail, ok, readJsonTerbatas, tanpaCache } from "@/server/lib/http";
import { asalPublik } from "@/server/lib/public-origin";
import { buatPembatasLaju } from "@/server/lib/rate-limit";
import { clientIp } from "@/server/lib/request";
import { authorize } from "@/server/rbac/guard";
import type { ModuleAction } from "@/server/rbac/modules";

/** Pelaku perubahan, untuk komkep_log & audit_log. */
export type AktorKomkep = { id: string; nama: string; ip: string | null };

export const aktorKomkep = (user: SessionUser, req: NextRequest): AktorKomkep => ({ id: user.id, nama: user.name, ip: clientIp(req) });

/** Membaca Excel memakan CPU: batasi per pengguna, jauh di atas pemakaian wajar. */
const lajuImpor = buatPembatasLaju({ batas: 20, jendelaMs: 60_000 });

/** Memeriksa PDF juga memakan CPU. */
const lajuUnggah = buatPembatasLaju({ batas: 30, jendelaMs: 60_000 });

/** CSRF: pertahanan berlapis di atas cookie SameSite. */
function tolakLintasSitus(req: NextRequest): void {
  const publik = asalPublik();
  if (permintaanLintasSitus(req.headers, publik ? [new URL(publik).host] : [])) {
    throw new ForbiddenError("Permintaan lintas situs ditolak");
  }
}

/** Permintaan berisi berkas: tolak lintas situs lalu batasi laju. */
const jagaBerkas = (pembatas: typeof lajuImpor) => (req: NextRequest, user: SessionUser): void => {
  tolakLintasSitus(req);
  const laju = pembatas(user.id);
  if (!laju.izin) throw new TooManyRequestsError(laju.ulangDetik);
};
export const jagaImpor = jagaBerkas(lajuImpor);
export const jagaUnggah = jagaBerkas(lajuUnggah);

/** Batas isi permintaan; formulir terisi penuh pun jauh di bawah ini. */
const MAKS_BODY = 16 * 1024;

/**
 * Route handler perubahan data: izin → asal permintaan → body JSON terbatas → kerjakan.
 * Pemeriksaan isi (Zod) ada di `kerja`.
 */
export function ruteUbah<P = unknown>(
  modul: string,
  aksi: ModuleAction,
  kerja: (isi: unknown, aktor: AktorKomkep, params: P) => Promise<unknown>,
) {
  return async (req: NextRequest, { params }: { params: Promise<P> }): Promise<Response> => {
    try {
      const user = await authorize(modul, aksi);
      tolakLintasSitus(req);
      const isi = await readJsonTerbatas(req, MAKS_BODY);
      return tanpaCache(ok((await kerja(isi, aktorKomkep(user, req), await params)) ?? null));
    } catch (err) {
      return tanpaCache(fail(err));
    }
  };
}
