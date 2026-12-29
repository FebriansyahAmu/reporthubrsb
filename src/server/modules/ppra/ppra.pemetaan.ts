import "server-only";
import { tanggalHariIniWita } from "@/lib/format";
import { getAppDb } from "@/server/db/app.client";
import { isSimgosConfigured } from "@/server/lib/env";
import { ConflictError, ValidationError } from "@/server/lib/errors";
import { createTtlCache } from "@/server/lib/ttl-cache";
import { tambahHari } from "@/server/modules/rl32/rl32.periode";
import { AKSI_PEMETAAN_PPRA } from "./ppra.constants";
import { queryObat, queryPemakaian } from "./ppra.dal";
import { nilaiObat } from "./ppra.hitung";
import type { SimpanPetaObat } from "./ppra.schema";
import type { DaftarObatPpra, ObatDinilai, ObatSimgos } from "./ppra.types";

export type AktorPpra = { id: string; nama: string; ip: string | null };

/** Barang obat jarang bertambah; dipakai di setiap pembukaan laporan. */
const cacheObat = createTtlCache<ObatSimgos[]>("ppra-obat", { ttlMs: 5 * 60_000, max: 1 });

/** Tabel belum dibuat (migrasi belum dijalankan): Prisma P2021. Laporan tetap jalan menurut nama obat. */
const tabelBelumAda = (e: unknown) => (e as { code?: string } | null)?.code === "P2021";

const bacaBaris = () => getAppDb().ppraObatPeta.findMany();
type BarisPeta = Awaited<ReturnType<typeof bacaBaris>>[number];

async function bacaSemua(): Promise<{ siap: boolean; rows: BarisPeta[] }> {
  try {
    return { siap: true, rows: await bacaBaris() };
  } catch (e) {
    if (tabelBelumAda(e)) return { siap: false, rows: [] };
    throw e;
  }
}

/** Semua barang obat beserta statusnya (+ apakah tabel pengaturannya sudah ada). */
export async function bacaObatDinilai(): Promise<{ siap: boolean; rows: BarisPeta[]; obat: ObatDinilai[] }> {
  const [{ siap, rows }, { value }] = await Promise.all([bacaSemua(), cacheObat.get("semua", queryObat)]);
  return { siap, rows, obat: nilaiObat(value, new Map(rows.map((r) => [r.barangId, r.dihitung]))) };
}

/** Isi panel: semua barang obat, yang paling sering diresepkan lebih dulu. */
export async function daftarObatPpra(): Promise<DaftarObatPpra> {
  if (!isSimgosConfigured()) return { siap: (await bacaSemua()).siap, obat: [] };
  const kini = tanggalHariIniWita();
  const [{ siap, rows, obat }, pakai] = await Promise.all([bacaObatDinilai(), queryPemakaian(tambahHari(kini, -364), tambahHari(kini, 1))]);
  const tersimpan = new Map(rows.map((r) => [r.barangId, r]));
  const daftar = obat.map(({ id, nama, kategori, aktif, zat, daftar, status, bawaan }) => {
    const s = tersimpan.get(id);
    return { id, nama, kategori, aktif, zat, daftar, status, bawaan, pemakaian: pakai.get(id) ?? 0, diaturOleh: s?.diubahOlehNama ?? null, diaturAt: s ? s.updatedAt.toISOString() : null };
  });
  return { siap, obat: daftar.sort((a, b) => b.pemakaian - a.pemakaian || a.nama.localeCompare(b.nama) || a.id - b.id) };
}

/** Nilai untuk jejak audit. */
type NilaiJejak = "hitung" | "kecualikan" | "bawaan";
const jejakDari = (row: BarisPeta | undefined): NilaiJejak => (!row ? "bawaan" : row.dihitung ? "hitung" : "kecualikan");

const isBentrok = (e: unknown) => ["P2002", "P2034"].includes((e as { code?: string } | null)?.code ?? "");

/** Simpan pengaturan obat. Perubahan & satu jejak audit ditulis dalam SATU transaksi. */
export async function simpanPetaObat(input: SimpanPetaObat, aktor: AktorPpra): Promise<DaftarObatPpra> {
  const { siap, rows, obat } = await bacaObatDinilai();
  if (!siap) throw new ConflictError("Tabel pengaturan obat PPRA belum dibuat. Jalankan migrasi laporan RL & PPRA terlebih dahulu.");
  const nama = new Map(obat.map((o) => [o.id, o.nama]));
  for (const p of input.perubahan) {
    if (!nama.has(p.barangId)) throw new ValidationError({ formErrors: [`Obat ${p.barangId} tidak ada di SIMGOS`], fieldErrors: {} });
  }

  const lama = new Map(rows.map((r) => [r.barangId, r]));
  const efektif = input.perubahan.map((p) => ({ ...p, dari: jejakDari(lama.get(p.barangId)) })).filter((p) => p.dari !== p.tujuan);
  if (efektif.length === 0) return daftarObatPpra();

  const db = getAppDb();
  try {
    await db.$transaction([
      ...efektif.map(({ barangId, tujuan }) => {
        const id = { barangId };
        if (tujuan === "bawaan") return db.ppraObatPeta.deleteMany({ where: id });
        const data = { dihitung: tujuan === "hitung", barangNama: nama.get(barangId)!.slice(0, 191), diubahOlehId: aktor.id, diubahOlehNama: aktor.nama };
        return db.ppraObatPeta.upsert({ where: id, create: { ...id, ...data }, update: data });
      }),
      db.auditLog.create({
        data: {
          actorId: aktor.id,
          actorName: aktor.nama,
          action: AKSI_PEMETAAN_PPRA,
          targetId: "ppra_obat_peta",
          metadata: { perubahan: efektif.map((p) => ({ obat: p.barangId, dari: p.dari, ke: p.tujuan })) },
          ip: aktor.ip,
        },
      }),
    ]);
  } catch (e) {
    if (isBentrok(e)) throw new ConflictError("Pengaturan obat baru saja diubah petugas lain. Buka ulang panel lalu simpan lagi.");
    throw e;
  }
  return daftarObatPpra();
}
