import "server-only";
import type { Prisma } from "@/generated/app/client";
import { getAppDb } from "@/server/db/app.client";
import { NotFoundError } from "@/server/lib/errors";
import { tanggalHariIniWita } from "@/lib/format";
import type { Profesi } from "./komkep.constants";
import { bacaUnitSemua } from "./komkep.dal";
import { namaLengkap } from "./komkep.impor";
import type { Prioritas, StatusPeserta, Untuk } from "./komkep.pelatihan.constants";
import { BATAS_RIWAYAT, keRiwayat, type RiwayatTampil } from "./komkep.proker.service";
import type { UnitRingkas } from "./komkep.tenaga.service";

/** Membaca kebutuhan pelatihan. Dari Data Tenaga hanya nama, profesi, unit, dan bertugas tidaknya; NIP dan SIP tidak ikut. */

export type PelatihanTampil = { id: string; nama: string; untuk: Untuk; prioritas: Prioritas | null; keterangan: string; versi: number };
export type PesertaTampil = { id: string; pelatihanId: string; tenagaId: string; tahun: number; status: StatusPeserta; catatan: string; versi: number };
export type PetugasPelatihan = {
  id: string;
  /** Nama lengkap dengan gelar. */
  nama: string;
  profesi: Profesi;
  unit: UnitRingkas | null;
  rangkap: UnitRingkas | null;
  bertugas: boolean;
};

export type KebutuhanPelatihan = {
  tahunIni: number;
  /** Urut nama. */
  pelatihan: PelatihanTampil[];
  peserta: PesertaTampil[];
  /** Semua yang bertugas, ditambah yang tidak lagi bertugas tetapi masih tercatat sebagai peserta. Urut nama. */
  petugas: PetugasPelatihan[];
  /** Unit menurut urutan tampilnya. */
  unit: UnitRingkas[];
};

export const tahunIniWita = (): number => Number(tanggalHariIniWita().slice(0, 4));

const PILIH_PELATIHAN = { id: true, nama: true, untuk: true, prioritas: true, keterangan: true, versi: true } satisfies Prisma.KomkepPelatihanSelect;
const PILIH_PESERTA = { id: true, pelatihanId: true, tenagaId: true, tahun: true, status: true, catatan: true, versi: true } satisfies Prisma.KomkepPelatihanPesertaSelect;
const PILIH_UNIT = { select: { id: true, nama: true, kelompok: true } } as const;
const PILIH_PETUGAS = {
  id: true,
  gelarDepan: true,
  nama: true,
  gelarBelakang: true,
  profesi: true,
  statusKerja: true,
  unit: PILIH_UNIT,
  unitRangkap: PILIH_UNIT,
} satisfies Prisma.KomkepTenagaSelect;

type BarisPelatihan = Prisma.KomkepPelatihanGetPayload<{ select: typeof PILIH_PELATIHAN }>;
type BarisPeserta = Prisma.KomkepPelatihanPesertaGetPayload<{ select: typeof PILIH_PESERTA }>;
type BarisPetugas = Prisma.KomkepTenagaGetPayload<{ select: typeof PILIH_PETUGAS }>;

// Kode di DB hanya ditulis lewat skemanya, jadi pasti salah satu dari daftarnya.
const kePelatihan = (p: BarisPelatihan): PelatihanTampil => ({ ...p, untuk: p.untuk as Untuk, prioritas: p.prioritas as Prioritas | null });
const kePeserta = (p: BarisPeserta): PesertaTampil => ({ ...p, status: p.status as StatusPeserta });
const kePetugas = (t: BarisPetugas): PetugasPelatihan => ({
  id: t.id,
  nama: namaLengkap(t),
  profesi: t.profesi as Profesi,
  unit: t.unit,
  rangkap: t.unitRangkap,
  bertugas: t.statusKerja === "AKTIF",
});

/** Peserta yang pelatihannya dan orangnya masih ada. */
export const PESERTA_AKTIF = { dihapusAt: null, pelatihan: { dihapusAt: null }, tenaga: { dihapusAt: null } } satisfies Prisma.KomkepPelatihanPesertaWhereInput;

const bacaPelatihan = () => getAppDb().komkepPelatihan.findMany({ where: { dihapusAt: null }, orderBy: { nama: "asc" }, select: PILIH_PELATIHAN });

export async function kebutuhanPelatihan(): Promise<KebutuhanPelatihan> {
  const db = getAppDb();
  const [pelatihan, peserta, petugas, unit] = await Promise.all([
    bacaPelatihan(),
    db.komkepPelatihanPeserta.findMany({ where: PESERTA_AKTIF, orderBy: [{ tahun: "asc" }, { id: "asc" }], select: PILIH_PESERTA }),
    db.komkepTenaga.findMany({
      where: { dihapusAt: null, OR: [{ statusKerja: "AKTIF" }, { pelatihan: { some: { dihapusAt: null, pelatihan: { dihapusAt: null } } } }] },
      orderBy: [{ nama: "asc" }, { id: "asc" }],
      select: PILIH_PETUGAS,
    }),
    bacaUnitSemua(),
  ]);
  return {
    tahunIni: tahunIniWita(),
    pelatihan: pelatihan.map(kePelatihan),
    peserta: peserta.map(kePeserta),
    petugas: petugas.map(kePetugas),
    unit: unit.map(({ id, nama, kelompok }) => ({ id, nama, kelompok })),
  };
}

export type PelatihanOrang = Pick<KebutuhanPelatihan, "tahunIni" | "pelatihan" | "peserta">;

/** Pelatihan satu orang untuk halaman detailnya, beserta daftar pelatihan yang bisa ditambahkan. */
export async function pelatihanOrang(tenagaId: string): Promise<PelatihanOrang> {
  const [pelatihan, peserta] = await Promise.all([
    bacaPelatihan(),
    getAppDb().komkepPelatihanPeserta.findMany({ where: { ...PESERTA_AKTIF, tenagaId }, orderBy: [{ tahun: "asc" }, { id: "asc" }], select: PILIH_PESERTA }),
  ]);
  return { tahunIni: tahunIniWita(), pelatihan: pelatihan.map(kePelatihan), peserta: peserta.map(kePeserta) };
}

/** Perubahan satu pelatihan beserta pesertanya. */
export async function riwayatPelatihan(id: string): Promise<RiwayatTampil[]> {
  const db = getAppDb();
  if (!(await db.komkepPelatihan.findFirst({ where: { id, dihapusAt: null }, select: { id: true } }))) {
    throw new NotFoundError("Pelatihan ini tidak ada atau sudah dihapus.");
  }
  const log = await db.komkepKegiatanLog.findMany({
    where: { objek: { in: ["PELATIHAN", "PESERTA"] }, objekId: id },
    orderBy: { id: "desc" },
    take: BATAS_RIWAYAT,
  });
  return log.map(keRiwayat);
}
