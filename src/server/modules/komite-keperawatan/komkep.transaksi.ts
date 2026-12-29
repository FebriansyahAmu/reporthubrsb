import "server-only";
import { randomBytes } from "node:crypto";
import { Prisma } from "@/generated/app/client";
import { getAppDb } from "@/server/db/app.client";
import { writeAudit } from "@/server/lib/audit";
import { ConflictError, ValidationError } from "@/server/lib/errors";
import type { AksiLog } from "./komkep.constants";
import type { AktorKomkep } from "./komkep.jaga";
import { simpanPosisiAkhirTahun } from "./komkep.posisi";
import type { AksiKegiatan } from "./komkep.proker.constants";

/** Satu transaksi berisi perubahan dan baris riwayatnya, dipakai semua layanan tulis modul ini. */

export type Tx = Prisma.TransactionClient;
type Pencatat<C> = (c: C) => Promise<void>;

/** `sasaran`: ID yang ditulis ke audit_log, bila ID orangnya tidak boleh terbaca di sana. */
type CatatanTenaga = { tenagaId: string | null; aksi: AksiLog; rincian?: Prisma.InputJsonObject; sasaran?: string };
export type PencatatTenaga = Pencatat<CatatanTenaga>;

/** `terbatas` = hanya terbaca pemegang izin disiplin. */
type CatatanKegiatan = { tahun: number; id: string; aksi: AksiKegiatan; terbatas?: boolean; rincian?: Prisma.InputJsonObject };
export type PencatatKegiatan = Pencatat<CatatanKegiatan>;

export const idBaru = () => randomBytes(12).toString("hex");

export const naik = { versi: { increment: 1 } };

export const salahIsi = (kolom: string, pesan: string) => new ValidationError({ formErrors: [], fieldErrors: { [kolom]: [pesan] } });

/** Formulir dibuka dari versi yang sudah lama → 409. `kini` = isian terbaru, untuk digabungkan di layar. */
export function pastikanVersi(lama: { versi: number }, versi: number, kini?: object) {
  if (lama.versi === versi) return;
  throw new ConflictError(
    kini ? "Data ini baru saja diubah orang lain." : "Data ini baru saja diubah orang lain. Tutup, lalu periksa lagi sebelum melanjutkan.",
    { kini, versi: lama.versi },
  );
}

/** P2002 = indeks unik (NIP, nomor izin, satu jadwal per bulan, …); P2034 = saling mengunci, atau P2010 bila terjadi di kueri pengunci. */
function berebut(e: unknown): boolean {
  if (!(e instanceof Prisma.PrismaClientKnownRequestError)) return false;
  if (e.code === "P2002" || e.code === "P2034") return true;
  return e.code === "P2010" && (e.meta?.driverAdapterError as Error | undefined)?.message === "TransactionWriteConflict";
}

async function transaksi<C extends { aksi: string }, T>(
  aktor: AktorKomkep,
  simpan: (tx: Tx, c: C) => Promise<unknown>,
  target: (c: C) => string | null,
  kerja: (tx: Tx, catat: Pencatat<C>) => Promise<T>,
): Promise<T> {
  const tercatat: C[] = [];
  let hasil: T;
  try {
    hasil = await getAppDb().$transaction(
      (tx) =>
        kerja(tx, async (c) => {
          await simpan(tx, c);
          tercatat.push(c);
        }),
      { maxWait: 10_000, timeout: 15_000 },
    );
  } catch (e) {
    if (berebut(e)) throw new ConflictError("Data yang sama baru saja disimpan orang lain. Muat ulang halaman, lalu periksa lagi.");
    throw e;
  }
  // Tanpa nama, NIP, atau isi perubahan: audit_log dibaca lebih banyak orang.
  for (const c of tercatat) {
    await writeAudit({ actorId: aktor.id, actorName: aktor.nama, action: `komkep.${c.aksi.toLowerCase()}`, targetId: target(c), ip: aktor.ip });
  }
  return hasil;
}

/** Perubahan data tenaga, izin, pengurusan, disiplin, dan unit → komkep_log. */
export async function jalankan<T>(aktor: AktorKomkep, kerja: (tx: Tx, catat: PencatatTenaga) => Promise<T>): Promise<T> {
  await simpanPosisiAkhirTahun();
  return transaksi<CatatanTenaga, T>(
    aktor,
    (tx, { tenagaId, aksi, rincian }) => tx.komkepLog.create({ data: { tenagaId, aksi, rincian, aktorId: aktor.id, aktorNama: aktor.nama } }),
    (c) => c.sasaran ?? c.tenagaId,
    kerja,
  );
}

/** Perubahan program kerja dan dokumen → komkep_kegiatan_log. */
export const jalankanKegiatan = <T>(aktor: AktorKomkep, kerja: (tx: Tx, catat: PencatatKegiatan) => Promise<T>): Promise<T> =>
  transaksi<CatatanKegiatan, T>(
    aktor,
    (tx, { id, ...c }) =>
      tx.komkepKegiatanLog.create({ data: { ...c, objek: c.aksi.split("_")[0], objekId: id, aktorId: aktor.id, aktorNama: aktor.nama } }),
    (c) => c.id,
    kerja,
  );
