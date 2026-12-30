import "server-only";
import type { Prisma } from "@/generated/app/client";
import { getAppDb } from "@/server/db/app.client";
import type { DataKredensial, HentiSip, IzinRingkas } from "./komkep.aturan";
import { AWALAN_DISIPLIN } from "./komkep.constants";
import type { DataDasbor } from "./komkep.dasbor";
import { namaLengkap, type KonteksImpor } from "./komkep.impor";

/** Kolom DATE ↔ "YYYY-MM-DD" (Prisma memakai tengah malam UTC). */
export const keDate = (iso: string): Date => new Date(`${iso}T00:00:00Z`);
export const keIso = (d: Date | null): string | null => d?.toISOString().slice(0, 10) ?? null;

const PILIH_KREDENSIAL = {
  nip: true,
  profesi: true,
  pendidikan: true,
  gelarBelakang: true,
  statusKerja: true,
  unit: { select: { kelompok: true, pelayanan: true } },
  unitRangkap: { select: { pelayanan: true } },
  izin: { where: { dihapusAt: null }, select: { jenis: true, nomor: true, tanggalTerbit: true, berlakuSampai: true } },
  proses: { where: { selesaiAt: null }, select: { id: true } },
  // Hanya yang memengaruhi SIP; selebihnya dibaca komkep.disiplin.service.ts untuk pemegang izinnya.
  disiplin: { where: { dihapusAt: null, selesaiAt: null, henti: { not: "" } }, select: { henti: true, tanggal: true } },
} satisfies Prisma.KomkepTenagaSelect;

type BarisKredensial = Prisma.KomkepTenagaGetPayload<{ select: typeof PILIH_KREDENSIAL }>;

const keIzin = (i: BarisKredensial["izin"][number]): IzinRingkas => ({
  jenis: i.jenis as IzinRingkas["jenis"],
  nomor: i.nomor,
  terbit: keIso(i.tanggalTerbit),
  sampai: keIso(i.berlakuSampai),
});

/** Baris DB → masukan aturan. Kode enum dijamin Zod/pemeriksa impor saat menulis. */
const keKredensial = (b: BarisKredensial): DataKredensial => ({
  nip: b.nip,
  profesi: b.profesi as DataKredensial["profesi"],
  pendidikan: b.pendidikan as DataKredensial["pendidikan"],
  gelarBelakang: b.gelarBelakang,
  statusKerja: b.statusKerja as DataKredensial["statusKerja"],
  unit: b.unit,
  unitRangkap: b.unitRangkap,
  izin: b.izin.map(keIzin),
  hentiSip: b.disiplin.map((t) => ({ sebab: t.henti as HentiSip["sebab"], mulai: keIso(t.tanggal)! })),
  prosesBerjalan: b.proses.length > 0,
});

const PILIH_UNIT = { select: { id: true, nama: true, kelompok: true, pelayanan: true } } as const;

const PILIH_DASBOR = {
  ...PILIH_KREDENSIAL,
  id: true,
  gelarDepan: true,
  nama: true,
  kepegawaian: true,
  jabatan: true,
  unit: PILIH_UNIT,
} satisfies Prisma.KomkepTenagaSelect;

/** Diurutkan menurut namanya sendiri, tanpa gelar depannya. */
const URUT_NAMA = [{ nama: "asc" }, { id: "asc" }] satisfies Prisma.KomkepTenagaOrderByWithRelationInput[];

/** Masukan dashboard: kredensial + kepegawaian & jabatan; nama hanya dipakai bila pembaca boleh. Urut nama. */
export async function bacaDasbor(): Promise<DataDasbor[]> {
  const baris = await getAppDb().komkepTenaga.findMany({ where: { dihapusAt: null }, orderBy: URUT_NAMA, select: PILIH_DASBOR });
  return baris.map((b) => ({
    ...keKredensial(b),
    kepegawaian: b.kepegawaian as DataDasbor["kepegawaian"],
    jabatan: b.jabatan,
    orang: { id: b.id, nama: namaLengkap(b), unit: b.unit?.nama ?? null },
  }));
}

/** Yang tidak ikut disalin tiap akhir tahun: nama, SIP, dan penghentiannya, lengkap dengan tanggalnya. */
export type SepanjangWaktu = {
  nama: string;
  nip: string | null;
  gelarBelakang: string;
  izin: IzinRingkas[];
  /** `selesai` = saat tindakannya ditandai selesai; null = masih berjalan. */
  henti: (HentiSip & { selesai: Date | null })[];
};

/** Menurut ID orang dan urut nama, termasuk yang sudah dihapus: tahun lalu ia bisa saja masih bertugas. */
export async function bacaSepanjangWaktu(): Promise<Map<string, SepanjangWaktu>> {
  const baris = await getAppDb().komkepTenaga.findMany({
    orderBy: URUT_NAMA,
    select: {
      id: true,
      gelarDepan: true,
      nama: true,
      gelarBelakang: true,
      nip: true,
      izin: PILIH_KREDENSIAL.izin,
      disiplin: { where: { dihapusAt: null, henti: { not: "" } }, select: { henti: true, tanggal: true, selesaiAt: true } },
    },
  });
  return new Map(
    baris.map((b) => [
      b.id,
      {
        nama: namaLengkap(b),
        nip: b.nip,
        gelarBelakang: b.gelarBelakang,
        izin: b.izin.map(keIzin),
        henti: b.disiplin.map((t) => ({ sebab: t.henti as HentiSip["sebab"], mulai: keIso(t.tanggal)!, selesai: t.selesaiAt })),
      },
    ]),
  );
}

const PILIH_DAFTAR = {
  ...PILIH_KREDENSIAL,
  id: true,
  gelarDepan: true,
  nama: true,
  jabatan: true,
  kepegawaian: true,
  unit: PILIH_UNIT,
  unitRangkap: PILIH_UNIT,
  proses: { where: { selesaiAt: null }, select: { id: true, tahap: true } },
} satisfies Prisma.KomkepTenagaSelect;

/** Semua tenaga yang tidak dihapus, urut nama, beserta masukan aturan statusnya. */
export async function bacaDaftar() {
  const baris = await getAppDb().komkepTenaga.findMany({
    where: { dihapusAt: null },
    orderBy: URUT_NAMA,
    select: PILIH_DAFTAR,
  });
  return baris.map((b) => ({ ...b, kredensial: keKredensial(b) }));
}

/** Satu orang lengkap: semua izin & proses (juga yang selesai). null = tidak ada atau dihapus. */
export async function bacaDetail(id: string) {
  const b = await getAppDb().komkepTenaga.findFirst({
    where: { id, dihapusAt: null },
    include: {
      unit: PILIH_UNIT,
      unitRangkap: PILIH_UNIT,
      izin: { orderBy: [{ berlakuSampai: "desc" }, { createdAt: "desc" }], include: { berkas: { where: { dihapusAt: null } } } },
      proses: { orderBy: { createdAt: "desc" } },
      disiplin: PILIH_KREDENSIAL.disiplin,
    },
  });
  if (!b) return null;
  const izin = b.izin.filter((i) => !i.dihapusAt);
  return {
    ...b,
    izin,
    izinTerhapus: b.izin.filter((i) => i.dihapusAt),
    kredensial: keKredensial({ ...b, izin, proses: b.proses.filter((p) => !p.selesaiAt) }),
  };
}

/** Tanpa `disiplin`, catatan disiplin tidak ikut terbaca dari DB sama sekali. */
export const bacaRiwayat = (tenagaId: string, batas: number, disiplin: boolean) =>
  getAppDb().komkepLog.findMany({
    where: { tenagaId, ...(!disiplin && { NOT: { aksi: { startsWith: AWALAN_DISIPLIN } } }) },
    orderBy: { id: "desc" },
    take: batas,
  });

/** Semua unit (juga yang nonaktif, karena bisa masih ditempati), urut tampil. */
export const bacaUnitSemua = () =>
  getAppDb().komkepUnit.findMany({
    orderBy: [{ urutan: "asc" }, { nama: "asc" }],
    select: { id: true, nama: true, kelompok: true, aktif: true },
  });

export const bacaUnitAktif = (db: Pick<Prisma.TransactionClient, "komkepUnit"> = getAppDb()) =>
  db.komkepUnit.findMany({ where: { aktif: true }, orderBy: [{ urutan: "asc" }, { nama: "asc" }], select: { id: true, nama: true } });

/** Orang yang dihapus, terbaru lebih dulu. */
export const bacaTerhapus = () =>
  getAppDb().komkepTenaga.findMany({
    where: { dihapusAt: { not: null } },
    orderBy: { dihapusAt: "desc" },
    select: { id: true, gelarDepan: true, nama: true, gelarBelakang: true, nip: true, jabatan: true, dihapusAt: true, unit: PILIH_UNIT },
  });

export const hitungTerhapus = () => getAppDb().komkepTenaga.count({ where: { dihapusAt: { not: null } } });

/** Catatan penghapusan terakhir tiap orang. */
export async function bacaLogHapus(tenagaId: string[]) {
  const log = await getAppDb().komkepLog.findMany({ where: { tenagaId: { in: tenagaId }, aksi: "HAPUS" }, orderBy: { id: "asc" } });
  return new Map(log.map((l) => [l.tenagaId!, l]));
}

/** Unit beserta jumlah orang yang menempatinya (utama maupun rangkap, tidak termasuk yang dihapus). */
export const bacaUnitPengaturan = () =>
  getAppDb().komkepUnit.findMany({
    orderBy: [{ urutan: "asc" }, { nama: "asc" }],
    include: { _count: { select: { tenaga: { where: { dihapusAt: null } }, tenagaRangkap: { where: { dihapusAt: null } } } } },
  });

/** Pembanding impor: unit aktif, semua orang (termasuk yang dihapus), dan nomor izin yang dipakai. */
export async function bacaKonteksImpor(
  db: Pick<Prisma.TransactionClient, "komkepUnit" | "komkepTenaga" | "komkepIzin"> = getAppDb(),
): Promise<KonteksImpor> {
  // Berurutan: di dalam transaksi semua query memakai satu koneksi.
  const unit = await bacaUnitAktif(db);
  const tenaga = await db.komkepTenaga.findMany({ select: { nama: true, nip: true, dihapusAt: true } });
  const nomorIzin = await db.komkepIzin.findMany({ where: { dihapusAt: null }, select: { jenis: true, nomor: true } });
  return { unit, nomorIzin, tenaga: tenaga.map((t) => ({ nama: t.nama, nip: t.nip, dihapus: t.dihapusAt !== null })) };
}
