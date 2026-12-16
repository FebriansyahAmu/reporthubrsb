import "server-only";
import { tanggalHariIniWita } from "@/lib/format";
import { getAppDb } from "@/server/db/app.client";
import { isSimgosConfigured } from "@/server/lib/env";
import { ConflictError, ValidationError } from "@/server/lib/errors";
import { tambahHari } from "@/server/modules/rl32/rl32.periode";
import { BUTIR_BY_ID } from "./rl38.constants";
import { queryCacahTindakan, queryTindakanLab } from "./rl38.dal";
import { kunciUnit, petaEfektif, unitTindakan } from "./rl38.hitung";
import type { SimpanPemetaanRl38Input, TujuanPetaRl38 } from "./rl38.schema";
import type { DaftarPemetaanRl38, PetaTersimpan, TindakanLab, TindakanPemetaan, UnitPemetaan } from "./rl38.types";

/** Aksi audit perubahan pemetaan (tabel `audit_log` DB aplikasi). */
export const AKSI_PEMETAAN_RL38 = "laporan.rl38.pemetaan";

export type AktorRl38 = { id: string; nama: string; ip: string | null };

/** Pemetaan tersimpan (DB aplikasi) per unit `tindakan:parameter`. */
export async function bacaPetaTersimpan(): Promise<Map<string, PetaTersimpan>> {
  const rows = await getAppDb().rl38TindakanPeta.findMany({ select: { tindakanId: true, parameterId: true, rlId: true } });
  return new Map(rows.map((r) => [kunciUnit(r.tindakanId, r.parameterId), r]));
}

const bacaBaris = () => getAppDb().rl38TindakanPeta.findMany();
type BarisPeta = Awaited<ReturnType<typeof bacaBaris>>[number];

function susunDaftar(
  tindakan: readonly TindakanLab[],
  rows: readonly BarisPeta[],
  pemakaian: ReadonlyMap<number, number>,
): DaftarPemetaanRl38 {
  const sisa = new Map(rows.map((r) => [kunciUnit(r.tindakanId, r.parameterId), r]));
  const susunUnit = (tindakanId: number, namaTindakan: string, u: { id: number; nama: string | null }, usang: boolean): UnitPemetaan => {
    const kunci = kunciUnit(tindakanId, u.id);
    const s = sisa.get(kunci);
    sisa.delete(kunci);
    return {
      parameterId: u.id,
      nama: u.nama,
      ...petaEfektif(namaTindakan, u.nama, s),
      usang,
      diubahOleh: s?.diubahOlehNama ?? null,
      diubahAt: s ? s.updatedAt.toISOString() : null,
    };
  };

  const daftar: TindakanPemetaan[] = tindakan.map((t) => ({
    id: t.id,
    nama: t.nama,
    aktif: t.aktif,
    pemakaian: pemakaian.get(t.id) ?? 0,
    unit: unitTindakan(t).map((u) => susunUnit(t.id, t.nama, u, false)),
  }));
  // Pemetaan yang tindakan/parameternya sudah tak aktif tetap tampil agar bisa dikosongkan.
  for (const r of [...sisa.values()]) {
    const u = susunUnit(r.tindakanId, r.tindakanNama, { id: r.parameterId, nama: r.parameterNama }, true);
    const induk = daftar.find((t) => t.id === r.tindakanId);
    if (induk) induk.unit.push(u);
    else daftar.push({ id: r.tindakanId, nama: r.tindakanNama, aktif: false, pemakaian: 0, unit: [u] });
  }
  daftar.sort((a, b) => b.pemakaian - a.pemakaian || Number(b.aktif) - Number(a.aktif) || a.nama.localeCompare(b.nama));
  return { tindakan: daftar };
}

/** Pemakaian ruang lab 12 bulan terakhir — mengurutkan panel: yang dipakai dulu. */
async function pemakaianSetahun(): Promise<Map<number, number>> {
  const kini = tanggalHariIniWita();
  const out = new Map<number, number>();
  for (const b of await queryCacahTindakan(`${tambahHari(kini, -364)} 00:00:00`, `${kini} 23:59:59`)) {
    if (b.diLab) out.set(b.tindakan, (out.get(b.tindakan) ?? 0) + b.n);
  }
  return out;
}

const tindakanLab = (): Promise<TindakanLab[]> => (isSimgosConfigured() ? queryTindakanLab() : Promise.resolve([]));

/** Tindakan lab + parameter hasil, pemetaannya (tersimpan / bawaan), dan pemakaiannya. */
export async function daftarPemetaanRl38(): Promise<DaftarPemetaanRl38> {
  const [tindakan, rows, pemakaian] = await Promise.all([
    tindakanLab(),
    bacaBaris(),
    isSimgosConfigured() ? pemakaianSetahun() : Promise.resolve(new Map<number, number>()),
  ]);
  return susunDaftar(tindakan, rows, pemakaian);
}

/** Nilai untuk jejak audit: ID baris RL, "kecualikan", atau "bawaan" (tanpa baris). */
type NilaiJejak = number | "kecualikan" | "bawaan";
const jejakDari = (row: { rlId: number | null } | undefined): NilaiJejak => (!row ? "bawaan" : (row.rlId ?? "kecualikan"));
const jejakTujuan = (t: TujuanPetaRl38): NilaiJejak => (t === "kosongkan" ? "bawaan" : t);

/** Simpanan lain mendahului: baris keburu dibuat (P2002) atau transaksi berebut kunci (P2034). */
const isBentrok = (e: unknown) => ["P2002", "P2034"].includes((e as { code?: string } | null)?.code ?? "");

const galat = (pesan: string) => new ValidationError({ formErrors: [pesan], fieldErrors: {} });

/**
 * Simpan perubahan pemetaan. Unit wajib tindakan/parameter lab SIMGOS yang masih
 * ada (yang usang hanya bisa dikosongkan) dan baris tujuan wajib ada di
 * formulir. Perubahan & satu jejak audit ditulis dalam SATU transaksi.
 */
export async function simpanPemetaanRl38(input: SimpanPemetaanRl38Input, aktor: AktorRl38): Promise<DaftarPemetaanRl38> {
  const db = getAppDb();
  const [tindakan, rows] = await Promise.all([tindakanLab(), bacaBaris()]);
  const unit = new Map(
    tindakan.flatMap((t) => unitTindakan(t).map((u) => [kunciUnit(t.id, u.id), { tindakan: t.nama, parameter: u.nama }] as const)),
  );
  const lama = new Map(rows.map((r) => [kunciUnit(r.tindakanId, r.parameterId), r]));

  for (const p of input.perubahan) {
    const kunci = kunciUnit(p.tindakanId, p.parameterId);
    if (!unit.has(kunci) && !(p.tujuan === "kosongkan" && lama.has(kunci))) {
      throw galat(`Pemeriksaan ${kunci} tidak terdaftar sebagai pemeriksaan laboratorium aktif di SIMGOS`);
    }
    if (typeof p.tujuan === "number" && !BUTIR_BY_ID.has(p.tujuan)) throw galat(`Baris ${p.tujuan} tidak ada di RL 3.8`);
  }

  const efektif = input.perubahan
    .map((p) => {
      const kunci = kunciUnit(p.tindakanId, p.parameterId);
      return { ...p, kunci, dari: jejakDari(lama.get(kunci)), ke: jejakTujuan(p.tujuan) };
    })
    .filter((p) => p.dari !== p.ke);
  if (efektif.length === 0) return daftarPemetaanRl38();

  try {
    await db.$transaction([
      ...efektif.map((p) => {
        const id = { tindakanId: p.tindakanId, parameterId: p.parameterId };
        if (p.tujuan === "kosongkan") return db.rl38TindakanPeta.deleteMany({ where: id });
        const u = unit.get(p.kunci)!;
        const data = {
          rlId: p.tujuan === "kecualikan" ? null : p.tujuan,
          tindakanNama: u.tindakan.slice(0, 191),
          parameterNama: u.parameter?.slice(0, 191) ?? null,
          diubahOlehId: aktor.id,
          diubahOlehNama: aktor.nama,
        };
        return db.rl38TindakanPeta.upsert({ where: { tindakanId_parameterId: id }, create: { ...id, ...data }, update: data });
      }),
      db.auditLog.create({
        data: {
          actorId: aktor.id,
          actorName: aktor.nama,
          action: AKSI_PEMETAAN_RL38,
          targetId: "rl38_tindakan_peta",
          metadata: { perubahan: efektif.map((p) => ({ tindakan: p.tindakanId, parameter: p.parameterId, dari: p.dari, ke: p.ke })) },
          ip: aktor.ip,
        },
      }),
    ]);
  } catch (e) {
    if (isBentrok(e)) throw new ConflictError("Pemetaan ini baru saja diubah petugas lain. Buka ulang panel lalu simpan lagi.");
    throw e;
  }
  return daftarPemetaanRl38();
}
