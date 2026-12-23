import "server-only";
import { queryRuanganRawatInap } from "@/server/modules/rl32/rl32.dal";
import { saranJenisPelayanan } from "@/server/modules/rl32/rl32.constants";
import { bacaPetaTersimpan } from "@/server/modules/rl32/rl32.pemetaan";
import { kelompokDariRl32 } from "./indikator.constants";
import type { RuangIndikator } from "./indikator.types";

/** Semua ID jenis pelayanan RL 3.2 dianggap sah: yang dibutuhkan hanya kelompoknya. */
const SEMUA_RL32: ReadonlySet<number> = new Set(Array.from({ length: 36 }, (_, i) => i + 1));

/**
 * Ruang rawat inap + kelompok RL 3.1 menurut pemetaan RL 3.2 (juknis: RL 3.1 bersumber
 * dari RL 3.2). Ruang yang belum dipetakan tidak dibuang: kelompoknya ditebak dari nama,
 * selain ruang intensif = Non Intensif. Kelompok mengikuti RUANGNYA, bukan SMF dokter,
 * supaya pasien dan tempat tidurnya selalu di baris yang sama.
 */
export async function ruangIndikator(): Promise<RuangIndikator[]> {
  const [ruang, peta] = await Promise.all([queryRuanganRawatInap(), bacaPetaTersimpan()]);
  return ruang.map((r) => {
    const p = peta.get(r.id);
    const rl = p ? p.rlId : (saranJenisPelayanan(r.nama, SEMUA_RL32) ?? 0);
    return { id: r.id, nama: r.nama || r.id, aktif: r.aktif, kelompok: rl == null ? null : kelompokDariRl32(rl), tebakan: !p };
  });
}
