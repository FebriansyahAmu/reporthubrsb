import "server-only";
import { tanggalHariIniWita } from "@/lib/format";
import { getAppDb } from "@/server/db/app.client";
import { isSimgosConfigured } from "@/server/lib/env";
import { ConflictError, ValidationError } from "@/server/lib/errors";
import { tambahHari } from "@/server/modules/rl32/rl32.periode";
import { AKSI_PEMETAAN_RL319 } from "./rl319.constants";
import { queryInap, queryJalan, queryPenjamin } from "./rl319.dal";
import { gabungPenjamin, petaEfektif } from "./rl319.hitung";
import type { SimpanPemetaanRl319Input, TujuanPetaRl319 } from "./rl319.schema";
import type { DaftarPemetaanRl319, PetaTersimpan } from "./rl319.types";

export type AktorRl319 = { id: string; nama: string; ip: string | null };

/** Tabel belum dibuat (migrasi belum dijalankan): Prisma P2021. Laporan tetap jalan dengan pemetaan bawaan. */
const tabelBelumAda = (e: unknown) => (e as { code?: string } | null)?.code === "P2021";

const bacaBaris = () => getAppDb().rl319PenjaminPeta.findMany();
type BarisPeta = Awaited<ReturnType<typeof bacaBaris>>[number];

async function bacaSemua(): Promise<{ siap: boolean; rows: BarisPeta[] }> {
  try {
    return { siap: true, rows: await bacaBaris() };
  } catch (e) {
    if (tabelBelumAda(e)) return { siap: false, rows: [] };
    throw e;
  }
}

const petaDari = (rows: readonly BarisPeta[]): PetaTersimpan => new Map(rows.map((r) => [r.penjaminId, r.rlId]));

/** Pemetaan tersimpan per ID cara bayar (+ apakah tabelnya sudah ada). */
export async function bacaPetaTersimpan(): Promise<{ siap: boolean; peta: PetaTersimpan }> {
  const { siap, rows } = await bacaSemua();
  return { siap, peta: petaDari(rows) };
}

/** Pasien per cara bayar setahun terakhir: menunjukkan cara bayar mana yang berpengaruh. */
async function pemakaianSetahun(): Promise<Map<number, number>> {
  const kini = tanggalHariIniWita();
  const dari = tambahHari(kini, -364);
  const besok = tambahHari(kini, 1);
  const [jalan, inap] = await Promise.all([queryJalan(dari, besok), queryInap(dari, besok)]);
  const out = new Map<number, number>();
  for (const x of jalan) out.set(x.penjamin, (out.get(x.penjamin) ?? 0) + x.n);
  for (const x of inap) out.set(x.penjamin, (out.get(x.penjamin) ?? 0) + x.keluar);
  return out;
}

/** Cara bayar SIMGOS, ditambah yang dipakai setahun terakhir atau pernah dipetakan, beserta barisnya. */
export async function daftarPemetaanRl319(): Promise<DaftarPemetaanRl319> {
  const { siap, rows } = await bacaSemua();
  if (!isSimgosConfigured()) return { siap, penjamin: [] };
  const [master, pakai] = await Promise.all([queryPenjamin(), pemakaianSetahun()]);
  const tersimpan = new Map(rows.map((r) => [r.penjaminId, r]));
  const peta = petaDari(rows);
  const penjamin = gabungPenjamin(master, [...pakai.keys(), ...tersimpan.keys()]).map((p) => {
    const s = tersimpan.get(p.id);
    return {
      ...p,
      ...petaEfektif(p.id, p.nama, peta),
      pemakaian: pakai.get(p.id) ?? 0,
      diubahOleh: s?.diubahOlehNama ?? null,
      diubahAt: s ? s.updatedAt.toISOString() : null,
    };
  });
  return { siap, penjamin: penjamin.sort((a, b) => b.pemakaian - a.pemakaian || a.id - b.id) };
}

/** Nilai untuk jejak audit: ID baris, "kecualikan", atau "bawaan" (tanpa baris tersimpan). */
type NilaiJejak = number | "kecualikan" | "bawaan";
const jejakDari = (row: { rlId: number | null } | undefined): NilaiJejak => (!row ? "bawaan" : (row.rlId ?? "kecualikan"));
const jejakTujuan = (t: TujuanPetaRl319): NilaiJejak => (t === "kosongkan" ? "bawaan" : t);

const isBentrok = (e: unknown) => ["P2002", "P2034"].includes((e as { code?: string } | null)?.code ?? "");

/**
 * Simpan perubahan pemetaan. Cara bayar wajib ada di panel (master SIMGOS, dipakai, atau
 * pernah dipetakan). Perubahan & satu jejak audit ditulis dalam SATU transaksi.
 */
export async function simpanPemetaanRl319(input: SimpanPemetaanRl319Input, aktor: AktorRl319): Promise<DaftarPemetaanRl319> {
  const daftar = await daftarPemetaanRl319();
  if (!daftar.siap) throw new ConflictError("Tabel pemetaan RL 3.19 belum dibuat. Jalankan migrasi laporan RL terlebih dahulu.");
  const dikenal = new Map(daftar.penjamin.map((p) => [p.id, p]));
  for (const p of input.perubahan) {
    if (!dikenal.has(p.penjaminId)) throw new ValidationError({ formErrors: [`Cara bayar ${p.penjaminId} tidak ada di SIMGOS`], fieldErrors: {} });
  }

  const db = getAppDb();
  const lama = new Map((await bacaBaris()).map((r) => [r.penjaminId, r]));
  const efektif = input.perubahan
    .map((p) => ({ ...p, dari: jejakDari(lama.get(p.penjaminId)), ke: jejakTujuan(p.tujuan) }))
    .filter((p) => p.dari !== p.ke);
  if (efektif.length === 0) return daftar;

  try {
    await db.$transaction([
      ...efektif.map((p) => {
        const id = { penjaminId: p.penjaminId };
        if (p.tujuan === "kosongkan") return db.rl319PenjaminPeta.deleteMany({ where: id });
        const data = {
          rlId: p.tujuan === "kecualikan" ? null : p.tujuan,
          penjaminNama: dikenal.get(p.penjaminId)!.nama.slice(0, 191),
          diubahOlehId: aktor.id,
          diubahOlehNama: aktor.nama,
        };
        return db.rl319PenjaminPeta.upsert({ where: id, create: { ...id, ...data }, update: data });
      }),
      db.auditLog.create({
        data: {
          actorId: aktor.id,
          actorName: aktor.nama,
          action: AKSI_PEMETAAN_RL319,
          targetId: "rl319_penjamin_peta",
          metadata: { perubahan: efektif.map((p) => ({ penjamin: p.penjaminId, dari: p.dari, ke: p.ke })) },
          ip: aktor.ip,
        },
      }),
    ]);
  } catch (e) {
    if (isBentrok(e)) throw new ConflictError("Pemetaan ini baru saja diubah petugas lain. Buka ulang panel lalu simpan lagi.");
    throw e;
  }
  return daftarPemetaanRl319();
}
