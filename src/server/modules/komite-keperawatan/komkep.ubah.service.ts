import "server-only";
import { randomBytes } from "node:crypto";
import type { z } from "zod";
import { Prisma } from "@/generated/app/client";
import { getAppDb } from "@/server/db/app.client";
import { writeAudit } from "@/server/lib/audit";
import { BusinessRuleError, ConflictError, NotFoundError, ValidationError } from "@/server/lib/errors";
import type { AksiLog, JenisIzin } from "./komkep.constants";
import { keDate, keIso } from "./komkep.dal";
import { kunciNama, namaLengkap } from "./komkep.impor";
import { bedaIsian, isianIzin, isianProses, isianTenaga } from "./komkep.isian";
import type { AktorKomkep } from "./komkep.jaga";
import { antrekanPenambahan, kunciTenaga } from "./komkep.kunci";
import type {
  NilaiIzin,
  NilaiProses,
  NilaiTenaga,
  NilaiUnit,
  skemaAlasan,
  skemaIzinBaru,
  skemaIzinUbah,
  skemaProsesUbah,
  skemaTenagaBaru,
  skemaTenagaUbah,
  skemaUnitUbah,
} from "./komkep.schema";

/**
 * Semua perubahan data tenaga, izin, pengurusan, dan unit. Setiap perubahan dan baris
 * riwayatnya ditulis dalam satu transaksi. Dua orang menyunting data yang sama: yang
 * kalah cepat mendapat 409 berisi data terbaru, sehingga formulirnya bisa menggabungkan
 * (`gabungIsian`) tanpa menghapus isiannya.
 */

export type Tx = Prisma.TransactionClient;
type Catatan = { tenagaId: string | null; aksi: AksiLog; rincian?: Prisma.InputJsonObject };
type Pencatat = (c: Catatan) => Promise<void>;
type Alasan = z.output<typeof skemaAlasan>;

export const idBaru = () => randomBytes(12).toString("hex");
const tanggal = (iso: string | null) => (iso ? keDate(iso) : null);

const salahIsi = (kolom: string, pesan: string) => new ValidationError({ formErrors: [], fieldErrors: { [kolom]: [pesan] } });

/** Formulir dibuka dari versi yang sudah lama → 409. `kini` = isian terbaru, untuk digabungkan di layar. */
function pastikanVersi(lama: { versi: number }, versi: number, kini?: Record<string, string>) {
  if (lama.versi === versi) return;
  throw new ConflictError(
    kini ? "Data ini baru saja diubah orang lain." : "Data ini baru saja diubah orang lain. Tutup, lalu periksa lagi sebelum melanjutkan.",
    { kini, versi: lama.versi },
  );
}

const naik = { versi: { increment: 1 } };

/** Satu transaksi berisi perubahan dan baris riwayatnya (`catat`). */
export async function jalankan<T>(aktor: AktorKomkep, kerja: (tx: Tx, catat: Pencatat) => Promise<T>): Promise<T> {
  const tercatat: Catatan[] = [];
  let hasil: T;
  try {
    hasil = await getAppDb().$transaction(
      (tx) =>
        kerja(tx, async (c) => {
          await tx.komkepLog.create({ data: { ...c, aktorId: aktor.id, aktorNama: aktor.nama } });
          tercatat.push(c);
        }),
      { maxWait: 10_000, timeout: 15_000 },
    );
  } catch (e) {
    // P2002 = indeks unik (NIP, nomor izin, satu pengurusan berjalan); P2034 = saling mengunci.
    if (e instanceof Prisma.PrismaClientKnownRequestError && (e.code === "P2002" || e.code === "P2034")) {
      throw new ConflictError("Data yang sama baru saja disimpan orang lain. Muat ulang halaman, lalu periksa lagi.");
    }
    throw e;
  }
  // Tanpa nama, NIP, atau isi perubahan: audit_log dibaca lebih banyak orang.
  for (const c of tercatat) {
    await writeAudit({ actorId: aktor.id, actorName: aktor.nama, action: `komkep.${c.aksi.toLowerCase()}`, targetId: c.tenagaId, ip: aktor.ip });
  }
  return hasil;
}

/* ------------------------------------------------------------------ tenaga */

const kolomTenaga = (n: NilaiTenaga) => ({
  gelarDepan: n.gelarDepan,
  nama: n.nama,
  gelarBelakang: n.gelarBelakang,
  nip: n.nip,
  jenisKelamin: n.jenisKelamin,
  tanggalLahir: tanggal(n.tanggalLahir),
  profesi: n.profesi,
  pendidikan: n.pendidikan,
  kepegawaian: n.kepegawaian,
  golongan: n.golongan,
  jabatan: n.jabatan,
  statusKerja: n.statusKerja,
  unitId: n.unitId,
  unitRangkapId: n.unitRangkapId,
  catatan: n.catatan,
});

type PilihanUnit = Pick<NilaiTenaga, "unitId" | "unitRangkapId">;

/** Unit yang baru dipilih harus ada dan masih dipakai. Mengembalikan nama semua unit yang disebut. */
async function periksaUnit(tx: Tx, baru: PilihanUnit, lama: PilihanUnit = { unitId: null, unitRangkapId: null }): Promise<Map<string, string>> {
  const id = [baru.unitId, baru.unitRangkapId, lama.unitId, lama.unitRangkapId].filter((x) => x !== null);
  if (id.length === 0) return new Map();
  const unit = new Map((await tx.komkepUnit.findMany({ where: { id: { in: id } } })).map((u) => [u.id, u]));
  for (const k of ["unitId", "unitRangkapId"] as const) {
    const pilih = baru[k];
    if (pilih && pilih !== lama[k] && !unit.get(pilih)?.aktif) throw salahIsi(k, "Unit ini sudah tidak dipakai. Pilih unit lain.");
  }
  return new Map([...unit].map(([k, u]) => [k, u.nama]));
}

async function periksaNip(tx: Tx, nip: string | null, kecuali?: string) {
  if (!nip) return;
  const pemilik = await tx.komkepTenaga.findUnique({ where: { nip } });
  if (!pemilik || pemilik.id === kecuali) return;
  throw salahIsi(
    "nip",
    pemilik.dihapusAt
      ? `NIP ini milik ${namaLengkap(pemilik)} yang datanya sudah dihapus. Pulihkan dari Data terhapus.`
      : `NIP ini sudah dipakai ${namaLengkap(pemilik)}.`,
  );
}

/** `izinId` = SIP yang ikut dicatat; berkasnya diunggah setelah ini. */
export async function tambahTenaga(
  d: z.output<typeof skemaTenagaBaru>,
  aktor: AktorKomkep,
): Promise<{ id: string; izinId: string | null }> {
  return jalankan(aktor, async (tx, catat) => {
    await antrekanPenambahan(tx);
    await periksaUnit(tx, d);
    await periksaNip(tx, d.nip);
    if (!d.orangBerbeda) {
      const semua = await tx.komkepTenaga.findMany({
        select: { gelarDepan: true, nama: true, gelarBelakang: true, nip: true, dihapusAt: true, unit: { select: { nama: true } } },
      });
      const sama = semua.find((t) => kunciNama(t.nama) === kunciNama(d.nama));
      if (sama) {
        throw new BusinessRuleError("Sudah ada orang dengan nama yang sama.", {
          senama: { nama: namaLengkap(sama), nip: sama.nip, unit: sama.unit?.nama ?? null, dihapus: sama.dihapusAt !== null },
        });
      }
    }
    const id = idBaru();
    await tx.komkepTenaga.create({ data: { id, ...kolomTenaga(d) } });
    await catat({ tenagaId: id, aksi: "TAMBAH" });
    const izinId = d.nomor ? await catatIzin(tx, catat, id, { ...d, jenis: "SIP" }) : null;
    return { id, izinId };
  });
}

export async function ubahTenaga(id: string, d: z.output<typeof skemaTenagaUbah>, aktor: AktorKomkep): Promise<{ berubah: boolean }> {
  return jalankan(aktor, async (tx, catat) => {
    await kunciTenaga(tx, id);
    const lama = await tx.komkepTenaga.findUniqueOrThrow({ where: { id } });
    const kini = isianTenaga({ ...lama, tanggalLahir: keIso(lama.tanggalLahir) });
    pastikanVersi(lama, d.versi, kini);
    const unit = await periksaUnit(tx, d, lama);
    const beda = bedaIsian(kini, isianTenaga(d));
    if (!beda) return { berubah: false };
    await periksaNip(tx, d.nip, id);
    await tx.komkepTenaga.update({ where: { id }, data: { ...kolomTenaga(d), ...naik } });
    // Riwayat menyimpan nama unit, bukan ID-nya: nama itulah yang dibaca kelak.
    for (const k of ["unitId", "unitRangkapId"]) if (beda[k]) beda[k] = [unit.get(beda[k][0]) ?? "", unit.get(beda[k][1]) ?? ""];
    await catat({ tenagaId: id, aksi: "UBAH", rincian: { ubah: beda } });
    return { berubah: true };
  });
}

export async function hapusTenaga(id: string, d: Alasan, aktor: AktorKomkep): Promise<void> {
  await jalankan(aktor, async (tx, catat) => {
    await kunciTenaga(tx, id);
    pastikanVersi(await tx.komkepTenaga.findUniqueOrThrow({ where: { id } }), d.versi);
    await tx.komkepTenaga.update({ where: { id }, data: { dihapusAt: new Date(), ...naik } });
    await catat({ tenagaId: id, aksi: "HAPUS", rincian: { alasan: d.alasan } });
  });
}

export async function pulihkanTenaga(id: string, aktor: AktorKomkep): Promise<void> {
  await jalankan(aktor, async (tx, catat) => {
    const { count } = await tx.komkepTenaga.updateMany({ where: { id, dihapusAt: { not: null } }, data: { dihapusAt: null, ...naik } });
    if (count === 0) throw new NotFoundError("Data ini sudah dipulihkan atau tidak ada.");
    await catat({ tenagaId: id, aksi: "PULIHKAN" });
  });
}

/* --------------------------------------------------------------- STR & SIP */

async function periksaNomor(tx: Tx, jenis: JenisIzin, nomor: string, kecuali?: string) {
  const sama = await tx.komkepIzin.findFirst({
    where: { jenis, nomor, dihapusAt: null, ...(kecuali && { id: { not: kecuali } }) },
    select: { tenaga: { select: { gelarDepan: true, nama: true, gelarBelakang: true } } },
  });
  if (sama) throw salahIsi("nomor", `Nomor ${jenis} ini sudah dicatat untuk ${namaLengkap(sama.tenaga)}.`);
}

const kolomIzin = (d: NilaiIzin) => ({
  nomor: d.nomor,
  penerbit: d.penerbit,
  tanggalTerbit: tanggal(d.terbit),
  berlakuSampai: tanggal(d.sampai),
});

async function catatIzin(tx: Tx, catat: Pencatat, tenagaId: string, d: NilaiIzin, menutupProses = false): Promise<string> {
  await periksaNomor(tx, d.jenis, d.nomor);
  const id = idBaru();
  await tx.komkepIzin.create({ data: { id, tenagaId, jenis: d.jenis, ...kolomIzin(d) } });
  const { nomor, terbit, sampai } = isianIzin(d);
  await catat({ tenagaId, aksi: "IZIN_TAMBAH", rincian: { jenis: d.jenis, isi: { nomor, terbit, sampai }, menutupProses } });
  return id;
}

/** Mencatat izin baru; izin lama tidak ditimpa. Bisa sekaligus menutup pengurusan yang berjalan. */
export async function tambahIzin(tenagaId: string, d: z.output<typeof skemaIzinBaru>, aktor: AktorKomkep): Promise<{ id: string }> {
  return jalankan(aktor, async (tx, catat) => {
    await kunciTenaga(tx, tenagaId);
    const id = await catatIzin(tx, catat, tenagaId, d, d.proses !== null);
    if (d.proses) {
      pastikanVersi(await prosesBerjalan(tx, tenagaId, d.proses.id), d.proses.versi);
      await tx.komkepProses.update({ where: { id: d.proses.id }, data: { tahap: "TERBIT", selesaiAt: new Date(), izinId: id, ...naik } });
    }
    return { id };
  });
}

export async function ubahIzin(
  tenagaId: string,
  izinId: string,
  d: z.output<typeof skemaIzinUbah>,
  aktor: AktorKomkep,
): Promise<{ berubah: boolean }> {
  return jalankan(aktor, async (tx, catat) => {
    await kunciTenaga(tx, tenagaId);
    const lama = await tx.komkepIzin.findFirst({ where: { id: izinId, tenagaId, jenis: d.jenis, dihapusAt: null } });
    if (!lama) throw new NotFoundError(`${d.jenis} ini tidak ada atau sudah dihapus.`);
    const kini = isianIzin({ nomor: lama.nomor, penerbit: lama.penerbit, terbit: keIso(lama.tanggalTerbit), sampai: keIso(lama.berlakuSampai) });
    pastikanVersi(lama, d.versi, kini);
    const beda = bedaIsian(kini, isianIzin(d));
    if (!beda) return { berubah: false };
    await periksaNomor(tx, d.jenis, d.nomor, izinId);
    await tx.komkepIzin.update({ where: { id: izinId }, data: { ...kolomIzin(d), ...naik } });
    await catat({ tenagaId, aksi: "IZIN_UBAH", rincian: { jenis: d.jenis, ubah: beda } });
    return { berubah: true };
  });
}

export async function hapusIzin(tenagaId: string, izinId: string, d: Alasan, aktor: AktorKomkep): Promise<void> {
  await jalankan(aktor, async (tx, catat) => {
    await kunciTenaga(tx, tenagaId);
    const lama = await tx.komkepIzin.findFirst({ where: { id: izinId, tenagaId, dihapusAt: null } });
    if (!lama) throw new NotFoundError("Data ini tidak ada atau sudah dihapus.");
    pastikanVersi(lama, d.versi);
    await tx.komkepIzin.update({ where: { id: izinId }, data: { dihapusAt: new Date(), ...naik } });
    await catat({ tenagaId, aksi: "IZIN_HAPUS", rincian: { jenis: lama.jenis, isi: { nomor: lama.nomor }, alasan: d.alasan } });
  });
}

export async function pulihkanIzin(tenagaId: string, izinId: string, aktor: AktorKomkep): Promise<void> {
  await jalankan(aktor, async (tx, catat) => {
    await kunciTenaga(tx, tenagaId);
    const lama = await tx.komkepIzin.findFirst({ where: { id: izinId, tenagaId, dihapusAt: { not: null } } });
    if (!lama) throw new NotFoundError("Data ini sudah dipulihkan atau tidak ada.");
    if (await tx.komkepIzin.count({ where: { jenis: lama.jenis, nomor: lama.nomor, dihapusAt: null } })) {
      throw new BusinessRuleError(`Nomor ${lama.jenis} ini sudah dicatat ulang, jadi yang lama tidak bisa dipulihkan.`);
    }
    await tx.komkepIzin.update({ where: { id: izinId }, data: { dihapusAt: null, ...naik } });
    await catat({ tenagaId, aksi: "IZIN_PULIHKAN", rincian: { jenis: lama.jenis, isi: { nomor: lama.nomor } } });
  });
}

/* -------------------------------------------------------------- pengurusan */

const kolomProses = (d: NilaiProses) => ({
  jenis: d.jenis,
  tahap: d.tahap,
  kendala: d.kendala,
  mulai: tanggal(d.mulai),
  target: tanggal(d.target),
});

async function prosesBerjalan(tx: Tx, tenagaId: string, id: string) {
  const p = await tx.komkepProses.findFirst({ where: { id, tenagaId, selesaiAt: null } });
  if (!p) throw new NotFoundError("Pengurusan ini sudah selesai atau dibatalkan. Muat ulang halaman.");
  return p;
}

export async function mulaiProses(tenagaId: string, d: NilaiProses, aktor: AktorKomkep): Promise<{ id: string }> {
  return jalankan(aktor, async (tx, catat) => {
    await kunciTenaga(tx, tenagaId);
    if (await tx.komkepProses.count({ where: { tenagaId, selesaiAt: null } })) {
      throw new BusinessRuleError("Sudah ada pengurusan yang berjalan untuk orang ini. Muat ulang halaman untuk melihatnya.");
    }
    const id = idBaru();
    await tx.komkepProses.create({ data: { id, tenagaId, ...kolomProses(d) } });
    await catat({ tenagaId, aksi: "PROSES_MULAI", rincian: { isi: { jenis: d.jenis, tahap: d.tahap } } });
    return { id };
  });
}

export async function ubahProses(
  tenagaId: string,
  prosesId: string,
  d: z.output<typeof skemaProsesUbah>,
  aktor: AktorKomkep,
): Promise<{ berubah: boolean }> {
  return jalankan(aktor, async (tx, catat) => {
    await kunciTenaga(tx, tenagaId);
    const lama = await prosesBerjalan(tx, tenagaId, prosesId);
    const kini = isianProses({ ...lama, mulai: keIso(lama.mulai), target: keIso(lama.target) });
    pastikanVersi(lama, d.versi, kini);
    const beda = bedaIsian(kini, isianProses(d));
    if (!beda) return { berubah: false };
    await tx.komkepProses.update({ where: { id: prosesId }, data: { ...kolomProses(d), ...naik } });
    await catat({ tenagaId, aksi: "PROSES_UBAH", rincian: { ubah: beda } });
    return { berubah: true };
  });
}

export async function batalkanProses(tenagaId: string, prosesId: string, d: Alasan, aktor: AktorKomkep): Promise<void> {
  await jalankan(aktor, async (tx, catat) => {
    await kunciTenaga(tx, tenagaId);
    pastikanVersi(await prosesBerjalan(tx, tenagaId, prosesId), d.versi);
    await tx.komkepProses.update({ where: { id: prosesId }, data: { tahap: "BATAL", selesaiAt: new Date(), ...naik } });
    await catat({ tenagaId, aksi: "PROSES_BATAL", rincian: { alasan: d.alasan } });
  });
}

/* -------------------------------------------------------------------- unit */

const isianUnit = (u: NilaiUnit) => ({ nama: u.nama, kelompok: u.kelompok, pelayanan: String(u.pelayanan), aktif: String(u.aktif) });

/** Nama unit unik walau beda spasi/tanda baca (impor mencocokkannya begitu); ejaan kelompok disamakan. */
async function rapikanUnit(tx: Tx, d: NilaiUnit, kecuali?: string) {
  const lain = (await tx.komkepUnit.findMany({ select: { id: true, nama: true, kelompok: true, urutan: true } })).filter((u) => u.id !== kecuali);
  if (lain.some((u) => kunciNama(u.nama) === kunciNama(d.nama))) throw salahIsi("nama", "Unit dengan nama ini sudah ada.");
  const kelompok = lain.find((u) => kunciNama(u.kelompok) === kunciNama(d.kelompok))?.kelompok ?? d.kelompok;
  return { nilai: { nama: d.nama, kelompok, pelayanan: d.pelayanan, aktif: d.aktif }, lain };
}

export async function tambahUnit(d: NilaiUnit, aktor: AktorKomkep): Promise<{ id: string }> {
  return jalankan(aktor, async (tx, catat) => {
    await antrekanPenambahan(tx);
    const { nilai, lain } = await rapikanUnit(tx, d);
    const akhir = (u: typeof lain) => Math.max(0, ...u.map((x) => x.urutan));
    const sekelompok = lain.filter((u) => u.kelompok === nilai.kelompok);
    const id = idBaru();
    // Unit baru tampil setelah teman sekelompoknya; kelompok baru di urutan terakhir.
    await tx.komkepUnit.create({ data: { id, ...nilai, urutan: sekelompok.length > 0 ? akhir(sekelompok) : akhir(lain) + 10 } });
    await catat({ tenagaId: null, aksi: "UNIT_TAMBAH", rincian: { unitId: id, isi: isianUnit(nilai) } });
    return { id };
  });
}

export async function ubahUnit(id: string, d: z.output<typeof skemaUnitUbah>, aktor: AktorKomkep): Promise<{ berubah: boolean }> {
  return jalankan(aktor, async (tx, catat) => {
    await antrekanPenambahan(tx);
    const lama = await tx.komkepUnit.findUnique({ where: { id } });
    if (!lama) throw new NotFoundError("Unit ini tidak ada.");
    if (lama.updatedAt.toISOString() !== d.diubahAt) {
      throw new ConflictError("Unit ini baru saja diubah orang lain. Muat ulang halaman untuk melihat isinya yang terbaru.");
    }
    const { nilai } = await rapikanUnit(tx, d, id);
    const beda = bedaIsian(isianUnit(lama), isianUnit(nilai));
    if (!beda) return { berubah: false };
    await tx.komkepUnit.update({ where: { id }, data: nilai });
    await catat({ tenagaId: null, aksi: "UNIT_UBAH", rincian: { unitId: id, nama: lama.nama, ubah: beda } });
    return { berubah: true };
  });
}
