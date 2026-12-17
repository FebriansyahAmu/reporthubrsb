import "server-only";
import { tanggalHariIniWita } from "@/lib/format";
import { getAppDb } from "@/server/db/app.client";
import { isSimgosConfigured } from "@/server/lib/env";
import { ConflictError, ValidationError } from "@/server/lib/errors";
import { tambahHari } from "@/server/modules/rl32/rl32.periode";
import { queryIcdKode } from "@/server/modules/verifikasi-klaim/koding.dal";
import { AKSI_PEMETAAN_RL311, BUTIR_BY_ID, rapikanKode, type SumberPeta } from "./rl311.constants";
import { queryDiagnosaGigi, queryRuangGigi, queryTindakanGigi, queryTindakanMaster } from "./rl311.dal";
import { kunciPeta, petaEfektif } from "./rl311.hitung";
import type { SimpanPemetaanRl311Input, TujuanPetaRl311 } from "./rl311.schema";
import type { DaftarPemetaanRl311, ItemPeta, PetaTersimpan } from "./rl311.types";

export type AktorRl311 = { id: string; nama: string; ip: string | null };

/** Tabel belum dibuat (migrasi belum dijalankan): Prisma P2021. Laporan tetap jalan dengan pemetaan bawaan. */
const tabelBelumAda = (e: unknown) => (e as { code?: string } | null)?.code === "P2021";

const bacaBaris = () => getAppDb().rl311Peta.findMany();
type BarisPeta = Awaited<ReturnType<typeof bacaBaris>>[number];

async function bacaSemua(): Promise<{ siap: boolean; rows: BarisPeta[] }> {
  try {
    return { siap: true, rows: await bacaBaris() };
  } catch (e) {
    if (tabelBelumAda(e)) return { siap: false, rows: [] };
    throw e;
  }
}

/** Pemetaan tersimpan per `sumber:kode` (+ apakah tabelnya sudah ada). */
export async function bacaPetaTersimpan(): Promise<{ siap: boolean; peta: PetaTersimpan }> {
  const { siap, rows } = await bacaSemua();
  return { siap, peta: new Map(rows.map((r) => [kunciPeta(r.sumber as SumberPeta, r.kode), r.rlId])) };
}

/** Nama ICD-10 per kode; kode berdigit lebih (K05.30) memakai nama induknya bila tak terdaftar. */
export async function namaIcd(kodes: readonly string[]): Promise<Map<string, string>> {
  const unik = [...new Set(kodes.map(rapikanKode))];
  const induk = (k: string) => (k.length > 5 ? k.slice(0, 5) : k.slice(0, 3));
  const daftar = await queryIcdKode("10", [...new Set([...unik, ...unik.map(induk)])]).catch(() => []);
  const nama = new Map(daftar.map((i) => [i.kode, i.nama]));
  return new Map(unik.map((k) => [k, nama.get(k) ?? nama.get(induk(k)) ?? k]));
}

/** Pemakaian 12 bulan terakhir di ruang gigi — mengurutkan panel: yang dipakai dulu. */
async function pemakaianSetahun() {
  const kini = tanggalHariIniWita();
  const dari = `${tambahHari(kini, -364)} 00:00:00`;
  const sampai = `${kini} 23:59:59`;
  const ruang = (await queryRuangGigi()).map((r) => r.id);
  const [tindakan, diagnosa] = await Promise.all([queryTindakanGigi(dari, sampai, ruang), queryDiagnosaGigi(dari, sampai, ruang)]);
  const t = new Map<number, number>();
  for (const c of tindakan) t.set(c.tindakan, (t.get(c.tindakan) ?? 0) + 1);
  const d = new Map<string, number>();
  for (const c of diagnosa) d.set(rapikanKode(c.kode), (d.get(rapikanKode(c.kode)) ?? 0) + 1);
  return { tindakan: t, diagnosa: d };
}

const urutItem = (a: ItemPeta, b: ItemPeta) =>
  b.pemakaian - a.pemakaian || Number(b.aktif) - Number(a.aktif) || a.nama.localeCompare(b.nama, "id");

/**
 * Isi panel: tindakan kedokteran gigi master + tindakan lain yang dipakai di ruang
 * gigi setahun terakhir (yang terang bukan kegiatan gigi, mis. karcis, tetap tampil
 * sebagai "tidak dilaporkan"); diagnosa = kode yang dipakai di ruang gigi setahun
 * terakhir. Keduanya ditambah yang pernah dipetakan.
 */
export async function daftarPemetaanRl311(): Promise<DaftarPemetaanRl311> {
  const { siap, rows } = await bacaSemua();
  if (!isSimgosConfigured()) return { siap, tindakan: [], diagnosa: [] };
  const pakai = await pemakaianSetahun();
  const tersimpan = new Map(rows.map((r) => [kunciPeta(r.sumber as SumberPeta, r.kode), r]));
  const peta: PetaTersimpan = new Map(rows.map((r) => [kunciPeta(r.sumber as SumberPeta, r.kode), r.rlId]));
  const idTersimpan = rows.filter((r) => r.sumber === "tindakan").map((r) => Number(r.kode));
  const master = await queryTindakanMaster([...new Set([...pakai.tindakan.keys(), ...idTersimpan])]);

  const item = (sumber: SumberPeta, kode: string, nama: string, jenis: number, aktif: boolean, pemakaian: number): ItemPeta => {
    const s = tersimpan.get(kunciPeta(sumber, kode));
    return {
      sumber,
      kode,
      nama,
      aktif,
      pemakaian,
      ...petaEfektif(sumber, kode, nama, jenis, peta),
      diubahOleh: s?.diubahOlehNama ?? null,
      diubahAt: s ? s.updatedAt.toISOString() : null,
    };
  };

  const tindakan = master.map((t) => item("tindakan", String(t.id), t.nama, t.jenis, t.aktif, pakai.tindakan.get(t.id) ?? 0));
  const kodeDiagnosa = [...new Set([...pakai.diagnosa.keys(), ...rows.filter((r) => r.sumber === "diagnosa").map((r) => r.kode)])];
  const nama = await namaIcd(kodeDiagnosa);
  const diagnosa = kodeDiagnosa.map((k) => item("diagnosa", k, nama.get(k) ?? k, -1, true, pakai.diagnosa.get(k) ?? 0));
  return { siap, tindakan: tindakan.sort(urutItem), diagnosa: diagnosa.sort(urutItem) };
}

type NilaiJejak = number | "kecualikan" | "bawaan";
const jejakDari = (row: { rlId: number | null } | undefined): NilaiJejak => (!row ? "bawaan" : (row.rlId ?? "kecualikan"));
const jejakTujuan = (t: TujuanPetaRl311): NilaiJejak => (t === "kosongkan" ? "bawaan" : t);

const isBentrok = (e: unknown) => ["P2002", "P2034"].includes((e as { code?: string } | null)?.code ?? "");
const galat = (pesan: string) => new ValidationError({ formErrors: [pesan], fieldErrors: {} });

/**
 * Simpan perubahan pemetaan. Kode wajib ada di panel (tindakan/diagnosa yang
 * dikenal) atau sudah pernah dipetakan (yang lama hanya bisa dikosongkan).
 * Perubahan & satu jejak audit ditulis dalam SATU transaksi.
 */
export async function simpanPemetaanRl311(input: SimpanPemetaanRl311Input, aktor: AktorRl311): Promise<DaftarPemetaanRl311> {
  const daftar = await daftarPemetaanRl311();
  if (!daftar.siap) throw new ConflictError("Tabel pemetaan RL 3.11 belum dibuat. Jalankan migrasi laporan RL terlebih dahulu.");
  const dikenal = new Map([...daftar.tindakan, ...daftar.diagnosa].map((i) => [kunciPeta(i.sumber, i.kode), i]));
  const db = getAppDb();
  const lama = new Map((await bacaBaris()).map((r) => [kunciPeta(r.sumber as SumberPeta, r.kode), r]));

  for (const p of input.perubahan) {
    const k = kunciPeta(p.sumber, p.kode);
    if (!dikenal.has(k) && !(p.tujuan === "kosongkan" && lama.has(k))) {
      throw galat(p.sumber === "tindakan" ? `Tindakan ${p.kode} tidak ada di daftar tindakan gigi` : `Diagnosa ${p.kode} tidak dipakai di poliklinik gigi`);
    }
    if (typeof p.tujuan === "number" && !BUTIR_BY_ID.has(p.tujuan)) throw galat(`Baris ${p.tujuan} tidak ada di RL 3.11`);
  }

  const efektif = input.perubahan
    .map((p) => {
      const k = kunciPeta(p.sumber, p.kode);
      return { ...p, k, dari: jejakDari(lama.get(k)), ke: jejakTujuan(p.tujuan) };
    })
    .filter((p) => p.dari !== p.ke);
  if (efektif.length === 0) return daftar;

  try {
    await db.$transaction([
      ...efektif.map((p) => {
        const id = { sumber: p.sumber, kode: p.kode };
        if (p.tujuan === "kosongkan") return db.rl311Peta.deleteMany({ where: id });
        const data = {
          rlId: p.tujuan === "kecualikan" ? null : p.tujuan,
          nama: (dikenal.get(p.k)?.nama ?? p.kode).slice(0, 191),
          diubahOlehId: aktor.id,
          diubahOlehNama: aktor.nama,
        };
        return db.rl311Peta.upsert({ where: { sumber_kode: id }, create: { ...id, ...data }, update: data });
      }),
      db.auditLog.create({
        data: {
          actorId: aktor.id,
          actorName: aktor.nama,
          action: AKSI_PEMETAAN_RL311,
          targetId: "rl311_peta",
          metadata: { perubahan: efektif.map((p) => ({ sumber: p.sumber, kode: p.kode, dari: p.dari, ke: p.ke })) },
          ip: aktor.ip,
        },
      }),
    ]);
  } catch (e) {
    if (isBentrok(e)) throw new ConflictError("Pemetaan ini baru saja diubah petugas lain. Buka ulang panel lalu simpan lagi.");
    throw e;
  }
  return daftarPemetaanRl311();
}
