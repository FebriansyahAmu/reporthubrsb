import "server-only";
import type { NextRequest } from "next/server";
import { MODUL_BERKAS_FORM_RM, MODUL_FORM_RM, MODUL_KELOLA_FORM_RM } from "@/features/form-rm/kategori";
import type { SessionUser } from "@/server/auth/session";
import { clientIp } from "@/server/lib/request";
import { can } from "@/server/rbac/permissions";
import type { Aktor } from "./isian.types";

/**
 * Hak berkas penunjang. Hasil pemeriksaan bisa dari unit mana pun, jadi izin satu
 * kategori form TIDAK membukanya: butuh `form-rm` (semua) atau `form-rm.berkas`.
 */
export type AktorBerkas = Aktor & { lihat: boolean; unggah: boolean; kelola: boolean };

export const MODUL_LIHAT_BERKAS: readonly string[] = [MODUL_FORM_RM, MODUL_BERKAS_FORM_RM];

export async function aktorBerkas(user: SessionUser, req?: NextRequest): Promise<AktorBerkas> {
  const punya = async (aksi: "view" | "create") =>
    (await Promise.all(MODUL_LIHAT_BERKAS.map((m) => can(user.role, m, aksi)))).some(Boolean);
  const [lihat, buat, kelola] = await Promise.all([punya("view"), punya("create"), can(user.role, MODUL_KELOLA_FORM_RM, "update")]);
  return { id: user.id, nama: user.name, ip: req ? clientIp(req) : null, lihat, unggah: lihat && buat, kelola: lihat && kelola };
}
