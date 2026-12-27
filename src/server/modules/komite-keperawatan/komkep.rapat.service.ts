import "server-only";
import type { Prisma } from "@/generated/app/client";
import { getAppDb } from "@/server/db/app.client";
import { NotFoundError } from "@/server/lib/errors";
import { PROFESI } from "./komkep.constants";
import { keDate, keIso } from "./komkep.dal";
import { namaLengkap } from "./komkep.impor";
import type { AksesDisiplin } from "./komkep.jaga";
import { kegiatanRahasia, keadaanJadwal } from "./komkep.proker.aturan";
import type { KeadaanJadwal, KelompokProker } from "./komkep.proker.constants";
import { BATAS_RIWAYAT, DOKUMEN_TERLIHAT, keBerkas, keRiwayat, type RiwayatTampil } from "./komkep.proker.service";
import { bisaDitetapkan, keadaanRapat, keadaanTindak, kiniWita, rapatEtik, sudahLewat, syaratNotula, urutTindak, type Kini } from "./komkep.rapat.aturan";
import type { JenisRapat, Kehadiran, KeadaanTindak, Penyelenggara } from "./komkep.rapat.constants";

/**
 * Membaca rapat: keadaannya dihitung di sini. Rapat terbatas disaring SEBELUM dikirim ke layar
 * (PRD Rapat §8.4 butir 11): tanpa izin disiplin hanya tanggal dan jamnya yang keluar, tindak
 * lanjutnya tidak ada, dan yang dibatalkan tidak disebut.
 */

export const rapatTerbaca = (r: { terbatas: boolean }, disiplin: AksesDisiplin): boolean => !r.terbatas || disiplin.lihat;
export const bolehKelolaRapat = (r: { penyelenggara: string; terbatas: boolean }, disiplin: AksesDisiplin): boolean => disiplin.ubah || !rapatEtik(r);

const setahun = (tahun: number) => ({ gte: keDate(`${tahun}-01-01`), lte: keDate(`${tahun}-12-31`) });

type BarisWaktu = { tanggal: Date; jamMulai: string; jamSelesai: string; ditetapkanAt: Date | null; dibatalkanAt: Date | null };
const waktuDari = (r: BarisWaktu) => ({ tanggal: keIso(r.tanggal)!, jamMulai: r.jamMulai, jamSelesai: r.jamSelesai });
export const keadaanDari = (r: BarisWaktu, kini: Kini) =>
  keadaanRapat({ ...waktuDari(r), ditetapkan: r.ditetapkanAt !== null, dibatalkan: r.dibatalkanAt !== null }, kini);

/* ------------------------------------------------------------------ daftar */

const SERTAKAN_RINGKAS = { peserta: { select: { kehadiran: true } }, _count: { select: { agenda: true } } } as const;

async function bacaBaris(where: Prisma.KomkepRapatWhereInput, take?: number) {
  return getAppDb().komkepRapat.findMany({ where: { ...where, dihapusAt: null }, orderBy: [{ tanggal: "asc" }, { jamMulai: "asc" }], include: SERTAKAN_RINGKAS, take });
}
type BarisRapat = Awaited<ReturnType<typeof bacaBaris>>[number];

const samarkan = (r: BarisWaktu, kini: Kini) => ({ tersamar: true as const, ...waktuDari(r), lewat: sudahLewat(waktuDari(r), kini) });
export type RapatTersamar = ReturnType<typeof samarkan>;

const ringkas = (r: BarisRapat, dokumen: number, kini: Kini) => ({
  tersamar: false as const,
  id: r.id,
  judul: r.judul,
  jenis: r.jenis as JenisRapat,
  penyelenggara: r.penyelenggara as Penyelenggara,
  terbatas: r.terbatas,
  ...waktuDari(r),
  tempat: r.tempat,
  keadaan: keadaanDari(r, kini),
  diundang: r.peserta.length,
  hadir: r.peserta.filter((p) => p.kehadiran === "HADIR").length,
  ditandai: r.peserta.filter((p) => p.kehadiran !== "").length,
  agenda: r._count.agenda,
  dokumen,
});
export type RapatRingkas = ReturnType<typeof ringkas>;
export type BarisDaftarRapat = RapatRingkas | RapatTersamar;

/** Semua rapat satu tahun, urut tanggal. */
export async function daftarRapat(tahun: number, disiplin: AksesDisiplin, kini = kiniWita()): Promise<BarisDaftarRapat[]> {
  const baris = await bacaBaris({ tanggal: setahun(tahun), ...(!disiplin.lihat && { NOT: { terbatas: true, dibatalkanAt: { not: null } } }) });
  const terbaca = baris.filter((r) => rapatTerbaca(r, disiplin));
  const jumlah = await getAppDb().komkepDokumen.groupBy({
    by: ["tautanId"],
    where: { tautan: "RAPAT", tautanId: { in: terbaca.map((r) => r.id) }, ...DOKUMEN_TERLIHAT(disiplin) },
    _count: true,
  });
  const dokumen = new Map(jumlah.map((d) => [d.tautanId, d._count]));
  return baris.map((r) => (rapatTerbaca(r, disiplin) ? ringkas(r, dokumen.get(r.id) ?? 0, kini) : samarkan(r, kini)));
}

export type TahunRapat = { tahun: number; jumlah: number; perluHasil: number };
/** Tahun yang punya rapat, ditambah tahun berjalan. Terbaru dulu. */
export async function tahunRapat(disiplin: AksesDisiplin, kini = kiniWita()): Promise<TahunRapat[]> {
  const db = getAppDb();
  const semua = await db.komkepRapat.findMany({
    where: { dihapusAt: null, ...(!disiplin.lihat && { NOT: { terbatas: true, dibatalkanAt: { not: null } } }) },
    select: { tanggal: true, jamMulai: true, jamSelesai: true, ditetapkanAt: true, dibatalkanAt: true, terbatas: true },
  });
  const peta = new Map<number, TahunRapat>([[Number(kini.tanggal.slice(0, 4)), { tahun: Number(kini.tanggal.slice(0, 4)), jumlah: 0, perluHasil: 0 }]]);
  for (const r of semua) {
    const tahun = r.tanggal.getUTCFullYear();
    const t = peta.get(tahun) ?? { tahun, jumlah: 0, perluHasil: 0 };
    t.jumlah++;
    if (rapatTerbaca(r, disiplin) && keadaanDari(r, kini) === "PERLU_HASIL") t.perluHasil++;
    peta.set(tahun, t);
  }
  return [...peta.values()].sort((a, b) => b.tahun - a.tahun);
}

/* ----------------------------------------------------------- tindak lanjut */

type BarisTindak = {
  id: string;
  agendaId: string | null;
  uraian: string;
  pjNama: string;
  target: Date;
  selesaiTanggal: Date | null;
  catatan: string;
  versi: number;
};
export type TindakTampil = {
  id: string;
  agendaId: string | null;
  uraian: string;
  pj: string;
  target: string;
  selesaiTanggal: string | null;
  catatan: string;
  versi: number;
  keadaan: KeadaanTindak;
};
const keTindak = (t: BarisTindak, hariIni: string): TindakTampil => {
  const waktu = { target: keIso(t.target)!, selesaiTanggal: keIso(t.selesaiTanggal) };
  return { id: t.id, agendaId: t.agendaId, uraian: t.uraian, pj: t.pjNama, catatan: t.catatan, versi: t.versi, ...waktu, keadaan: keadaanTindak(waktu, hariIni) };
};

export type TindakBerasal = TindakTampil & {
  rapat: { id: string; judul: string; tanggal: string; penyelenggara: Penyelenggara };
  /** Boleh mencatat perkembangannya (selain izin modulnya). */
  bolehKelola: boolean;
};

/** Yang belum selesai dari semua tahun, dan yang sudah selesai dari rapat tahun itu. */
export async function daftarTindak(tahun: number, disiplin: AksesDisiplin, kini = kiniWita()): Promise<TindakBerasal[]> {
  const baris = await getAppDb().komkepRapatTindak.findMany({
    where: {
      rapat: { dihapusAt: null, dibatalkanAt: null, ...(!disiplin.lihat && { terbatas: false }) },
      OR: [{ selesaiTanggal: null }, { rapat: { tanggal: setahun(tahun) } }],
    },
    include: { rapat: { select: { id: true, judul: true, tanggal: true, penyelenggara: true, terbatas: true } } },
  });
  return urutTindak(
    baris.map((t) => ({
      ...keTindak(t, kini.tanggal),
      rapat: { id: t.rapat.id, judul: t.rapat.judul, tanggal: keIso(t.rapat.tanggal)!, penyelenggara: t.rapat.penyelenggara as Penyelenggara },
      bolehKelola: bolehKelolaRapat(t.rapat, disiplin),
    })),
  );
}

/* --------------------------------------------------------------- satu rapat */

export const SERTAKAN_ISI = {
  peserta: { orderBy: [{ urutan: "asc" }, { id: "asc" }] },
  agenda: { orderBy: [{ urutan: "asc" }, { id: "asc" }] },
  tindak: { orderBy: [{ urutan: "asc" }, { id: "asc" }] },
} satisfies Prisma.KomkepRapatInclude;

export type PesertaTampil = { id: string; tenagaId: string | null; nama: string; jabatan: string; kehadiran: Kehadiran | "" };
export type KegiatanRapat = { jadwalId: string; nama: string; kelompok: KelompokProker; bulan: number; tahun: number; keadaan: KeadaanJadwal };

const cariRapat = (id: string) => getAppDb().komkepRapat.findFirst({ where: { id, dihapusAt: null }, include: SERTAKAN_ISI });

async function susunRapat(r: NonNullable<Awaited<ReturnType<typeof cariRapat>>>, disiplin: AksesDisiplin, kini: Kini) {
  const db = getAppDb();
  const [dokumen, jadwal, batal] = await Promise.all([
    db.komkepDokumen.findMany({
      where: { tautan: "RAPAT", tautanId: r.id, ...DOKUMEN_TERLIHAT(disiplin) },
      orderBy: [{ tanggal: "asc" }, { createdAt: "asc" }],
    }),
    db.komkepProkerJadwal.findMany({ where: { rapatId: r.id, dihapusAt: null }, include: { kegiatan: true }, orderBy: { bulan: "asc" } }),
    r.dibatalkanAt ? db.komkepKegiatanLog.findFirst({ where: { objek: "RAPAT", objekId: r.id, aksi: "RAPAT_BATAL" }, orderBy: { id: "desc" } }) : null,
  ]);
  const berkas = dokumen.map(keBerkas);
  const adaPindaian = berkas.some((b) => b.jenis === "NOTULA");
  return {
    tersamar: false as const,
    id: r.id,
    judul: r.judul,
    jenis: r.jenis as JenisRapat,
    penyelenggara: r.penyelenggara as Penyelenggara,
    terbatas: r.terbatas,
    ...waktuDari(r),
    tempat: r.tempat,
    pimpinan: r.pimpinan,
    notulis: r.notulis,
    keadaan: keadaanDari(r, kini),
    ditetapkan: r.ditetapkanAt ? { at: r.ditetapkanAt.toISOString(), oleh: r.ditetapkanOlehNama ?? "" } : null,
    dibatalkan: r.dibatalkanAt
      ? { at: r.dibatalkanAt.toISOString(), oleh: batal?.aktorNama ?? "", alasan: ((batal?.rincian ?? {}) as { alasan?: string }).alasan ?? "" }
      : null,
    versi: r.versi,
    hariIni: kini.tanggal,
    peserta: r.peserta.map((p): PesertaTampil => ({ id: p.id, tenagaId: p.tenagaId, nama: p.nama, jabatan: p.jabatan, kehadiran: p.kehadiran as Kehadiran | "" })),
    agenda: r.agenda.map((a) => ({ id: a.id, pokok: a.pokok, pembahasan: a.pembahasan, keputusan: a.keputusan })),
    tindak: r.tindak.map((t) => keTindak(t, kini.tanggal)),
    dokumen: berkas,
    kegiatan: jadwal
      .filter((j) => !kegiatanRahasia(j.kegiatan) || disiplin.lihat)
      .map((j): KegiatanRapat => ({
        jadwalId: j.id,
        nama: j.kegiatan.nama,
        kelompok: j.kegiatan.kelompok as KelompokProker,
        bulan: j.bulan,
        tahun: j.kegiatan.tahun,
        keadaan: keadaanJadwal({ mulai: keIso(j.mulai), selesai: keIso(j.selesai), nihil: j.nihil, tidakDilaksanakan: j.tidakDilaksanakan }, j.kegiatan.tahun, j.bulan, kini.tanggal),
      })),
    syarat: syaratNotula(r),
    adaPindaian,
    bisaDitetapkan: r.tanggal <= keDate(kini.tanggal) && bisaDitetapkan(r, adaPindaian),
    /** Boleh mengubah rapat ini dan isinya (selain izin modulnya). */
    bolehKelola: bolehKelolaRapat(r, disiplin),
  };
}
export type RapatTampil = Awaited<ReturnType<typeof susunRapat>>;

/** Satu rapat lengkap, atau hanya waktunya bila pembacanya tidak berizin (yang batal tidak disebut sama sekali). null = tidak ada. */
export async function bacaRapat(id: string, disiplin: AksesDisiplin, kini = kiniWita()): Promise<RapatTampil | RapatTersamar | null> {
  const r = await cariRapat(id);
  if (!r) return null;
  if (rapatTerbaca(r, disiplin)) return susunRapat(r, disiplin, kini);
  return r.dibatalkanAt ? null : samarkan(r, kini);
}

/** Riwayat rapat beserta berkasnya. */
export async function riwayatRapat(id: string, disiplin: AksesDisiplin): Promise<RiwayatTampil[]> {
  const db = getAppDb();
  const r = await db.komkepRapat.findFirst({ where: { id, dihapusAt: null }, select: { terbatas: true } });
  if (!r || !rapatTerbaca(r, disiplin)) throw new NotFoundError("Rapat ini tidak ada.");
  const terbatas = disiplin.lihat ? {} : { terbatas: false };
  const dokumen = await db.komkepDokumen.findMany({ where: { tautan: "RAPAT", tautanId: id, ...terbatas }, select: { id: true } });
  const log = await db.komkepKegiatanLog.findMany({
    where: { ...terbatas, OR: [{ objek: "RAPAT", objekId: id }, { objek: "DOKUMEN", objekId: { in: dokumen.map((d) => d.id) } }] },
    orderBy: { id: "desc" },
    take: BATAS_RIWAYAT,
  });
  return log.map(keRiwayat);
}

/* ----------------------------------------------- bahan formulir (izin ubah) */

export type PilihanTenaga = { id: string; nama: string; jabatan: string; unit: string; bertugas: boolean };
/** Jabatan yang tercatat, atau profesinya. */
export const jabatanPeserta = (t: { jabatan: string; profesi: string }): string => t.jabatan || PROFESI[t.profesi as keyof typeof PROFESI] || "";

/** Yang bisa diundang: nama, jabatan, dan unit saja; NIP dan status SIP tidak ikut. */
export async function pilihanTenaga(): Promise<PilihanTenaga[]> {
  const semua = await getAppDb().komkepTenaga.findMany({
    where: { dihapusAt: null },
    orderBy: { nama: "asc" },
    select: { id: true, gelarDepan: true, nama: true, gelarBelakang: true, jabatan: true, profesi: true, statusKerja: true, unit: { select: { nama: true } } },
  });
  return semua.map((t) => ({ id: t.id, nama: namaLengkap(t), jabatan: jabatanPeserta(t), unit: t.unit?.nama ?? "", bertugas: t.statusKerja === "AKTIF" }));
}

export type RapatSumber = { id: string; judul: string; tanggal: string; penyelenggara: Penyelenggara; peserta: number };
/** Rapat terakhir tiap penyelenggara yang punya peserta: sumber "salin peserta". */
export async function sumberPeserta(disiplin: AksesDisiplin, kecuali?: string): Promise<RapatSumber[]> {
  const db = getAppDb();
  const penyelenggara = await db.komkepRapat.groupBy({ by: ["penyelenggara"], where: { dihapusAt: null } });
  const terakhir = await Promise.all(
    penyelenggara.map((p) =>
      db.komkepRapat.findFirst({
        where: {
          penyelenggara: p.penyelenggara,
          dihapusAt: null,
          dibatalkanAt: null,
          peserta: { some: {} },
          ...(!disiplin.lihat && { terbatas: false }),
          ...(kecuali && { id: { not: kecuali } }),
        },
        // Yang paling baru dibuat, bukan yang tanggalnya paling jauh: itu susunan peserta yang terakhir dipakai.
        orderBy: [{ createdAt: "desc" }, { tanggal: "asc" }],
        select: { id: true, judul: true, tanggal: true, penyelenggara: true, _count: { select: { peserta: true } } },
      }),
    ),
  );
  return terakhir.flatMap((r) =>
    r ? [{ id: r.id, judul: r.judul, tanggal: keIso(r.tanggal)!, penyelenggara: r.penyelenggara as Penyelenggara, peserta: r._count.peserta }] : [],
  );
}

export type SalinanPeserta = { sumber: RapatSumber; peserta: { tenagaId: string | null; nama: string; jabatan: string }[] };
/** Peserta rapat sebelumnya, untuk disalin di dialog peserta. */
export async function salinanPeserta(r: Pick<RapatTampil, "id" | "penyelenggara">, disiplin: AksesDisiplin): Promise<SalinanPeserta | null> {
  const semua = await sumberPeserta(disiplin, r.id);
  const sumber = semua.find((s) => s.penyelenggara === r.penyelenggara) ?? semua[0];
  if (!sumber) return null;
  const peserta = await getAppDb().komkepRapatPeserta.findMany({
    where: { rapatId: sumber.id, OR: [{ tenagaId: null }, { tenaga: { dihapusAt: null } }] },
    orderBy: { urutan: "asc" },
    select: { tenagaId: true, nama: true, jabatan: true },
  });
  return { sumber, peserta };
}

export type PilihanJadwal = KegiatanRapat & { terpasang: boolean; rapatLain: boolean };
/** Jadwal program kerja di tahun rapatnya yang bisa dihubungkan. */
export async function pilihanJadwal(r: Pick<RapatTampil, "id" | "tanggal" | "terbatas" | "hariIni">, disiplin: AksesDisiplin): Promise<PilihanJadwal[]> {
  const tahun = Number(r.tanggal.slice(0, 4));
  const semua = await getAppDb().komkepProkerJadwal.findMany({
    where: { dihapusAt: null, kegiatan: { tahun, dihapusAt: null } },
    include: { kegiatan: true },
    orderBy: [{ bulan: "asc" }, { kegiatan: { urutan: "asc" } }],
  });
  return semua.flatMap((j): PilihanJadwal[] => {
    const data = { mulai: keIso(j.mulai), selesai: keIso(j.selesai), nihil: j.nihil, tidakDilaksanakan: j.tidakDilaksanakan };
    const keadaan = keadaanJadwal(data, tahun, j.bulan, r.hariIni);
    const terpasang = j.rapatId === r.id;
    if (!terpasang && (keadaan === "NIHIL" || keadaan === "TIDAK")) return [];
    // Menghubungkannya membuka bahwa kasusnya ada: hanya dari rapat terbatas, oleh pemegang izinnya.
    if (kegiatanRahasia(j.kegiatan) && !(disiplin.ubah && r.terbatas)) return [];
    return [{ jadwalId: j.id, nama: j.kegiatan.nama, kelompok: j.kegiatan.kelompok as KelompokProker, bulan: j.bulan, tahun, keadaan, terpasang, rapatLain: j.rapatId !== null && !terpasang }];
  });
}

/* --------------------------------------------------------------- dashboard */

export type RingkasRapat = { berikut: BarisDaftarRapat | null; hariIni: string; perluHasil: number; terlambat: number; berjalan: number };
/** Kartu dashboard: rapat terdekat dan yang belum beres dari semua tahun. */
export async function ringkasRapat(disiplin: AksesDisiplin, kini = kiniWita()): Promise<RingkasRapat> {
  const hidup = { ditetapkanAt: null, dibatalkanAt: null };
  const terbaca = disiplin.lihat ? {} : { terbatas: false };
  const db = getAppDb();
  const [mendatang, lewat, tindak] = await Promise.all([
    bacaBaris({ ...hidup, tanggal: { gte: keDate(kini.tanggal) } }, 10),
    db.komkepRapat.findMany({
      where: { ...hidup, ...terbaca, dihapusAt: null, tanggal: { lte: keDate(kini.tanggal) } },
      select: { tanggal: true, jamMulai: true, jamSelesai: true, ditetapkanAt: true, dibatalkanAt: true },
    }),
    db.komkepRapatTindak.findMany({ where: { selesaiTanggal: null, rapat: { dihapusAt: null, dibatalkanAt: null, ...terbaca } }, select: { target: true } }),
  ]);
  const berikut = mendatang.find((r) => keadaanDari(r, kini) === "TERJADWAL");
  const terlambat = tindak.filter((t) => keIso(t.target)! < kini.tanggal).length;
  return {
    berikut: berikut ? (rapatTerbaca(berikut, disiplin) ? ringkas(berikut, 0, kini) : samarkan(berikut, kini)) : null,
    hariIni: kini.tanggal,
    perluHasil: lewat.filter((r) => keadaanDari(r, kini) === "PERLU_HASIL").length,
    terlambat,
    berjalan: tindak.length - terlambat,
  };
}
