import "server-only";
import { tanggalHariIniWita } from "@/lib/format";
import type { KomkepDokumen } from "@/generated/app/client";
import { getAppDb } from "@/server/db/app.client";
import { NotFoundError } from "@/server/lib/errors";
import { keIso } from "./komkep.dal";
import type { AksesDisiplin } from "./komkep.jaga";
import {
  capaianProker,
  catatanPelaksanaan,
  kegiatanRahasia,
  keadaanJadwal,
  kunciBulan,
  laporanEvaluasi,
  laporanKegiatan,
  SEMUA_BULAN,
  susunTugas,
  terlaksana,
  terlambatDilaksanakan,
} from "./komkep.proker.aturan";
import { DAFTAR_KELOMPOK, TAHUN_PROKER_AWAL, type JenisDokumen, type KelompokProker } from "./komkep.proker.constants";
import { kalimatKegiatan } from "./komkep.proker.isian";

/**
 * Membaca program kerja: semua keadaan dan capaian dihitung di sini. Yang rahasia disaring
 * SEBELUM dikirim ke layar (PRD Program Kerja §9): tanpa izin disiplin, dokumen terbatas
 * tidak ada, dan Selesai/Nihil pada kegiatan "bila terjadi pelanggaran" tidak dibedakan.
 */

export type BerkasTampil = {
  id: string;
  jenis: JenisDokumen;
  judul: string;
  nomor: string;
  /** Tanggal dokumennya, bukan tanggal unggah. */
  tanggal: string;
  terbatas: boolean;
  nama: string;
  mime: string;
  ukuran: number;
  halaman: number;
  oleh: string;
  diunggahAt: string;
  versi: number;
};

export const keBerkas = (d: KomkepDokumen): BerkasTampil => ({
  id: d.id,
  jenis: d.jenis as JenisDokumen,
  judul: d.judul,
  nomor: d.nomor,
  tanggal: keIso(d.tanggal)!,
  terbatas: d.terbatas,
  nama: d.nama,
  mime: d.mime,
  ukuran: d.ukuran,
  halaman: d.halaman,
  oleh: d.diunggahOlehNama,
  diunggahAt: d.createdAt.toISOString(),
  versi: d.versi,
});

/** Dokumen yang belum dihapus dan boleh dilihat pembacanya. */
export const DOKUMEN_TERLIHAT = (disiplin: AksesDisiplin) => ({ dihapusAt: null, ...(!disiplin.lihat && { terbatas: false }) });

const bacaBaris = (tahun: number) =>
  getAppDb().komkepProker.findUnique({
    where: { tahun },
    include: {
      kegiatan: {
        where: { dihapusAt: null },
        orderBy: [{ urutan: "asc" }, { createdAt: "asc" }],
        include: { jadwal: { where: { dihapusAt: null }, orderBy: { bulan: "asc" } } },
      },
    },
  });
type BarisKegiatan = NonNullable<Awaited<ReturnType<typeof bacaBaris>>>["kegiatan"][number];
type BarisJadwal = BarisKegiatan["jadwal"][number];

/** Kelompok menurut urutan tampilnya, lalu urutan di dalam kelompok (urutan sort dipertahankan). */
const urutKelompok = <T extends { kelompok: string }>(k: readonly T[]) => DAFTAR_KELOMPOK.flatMap((g) => k.filter((x) => x.kelompok === g));

/** Rapat yang menjalankan jadwal; judul dan alamatnya hanya bagi yang boleh membukanya. */
export type RapatJadwal = { id: string | null; judul: string | null; tanggal: string; jamMulai: string; jamSelesai: string };
export type BerkasJadwal = BerkasTampil & { /** Diunggah di rapatnya, dikelola dari sana. */ dariRapat: boolean };

function susunJadwal(k: BarisKegiatan, j: BarisJadwal, dokumen: DokumenTahun, disiplin: AksesDisiplin, hariIni: string) {
  const data = { mulai: keIso(j.mulai), selesai: keIso(j.selesai), nihil: j.nihil, tidakDilaksanakan: j.tidakDilaksanakan };
  const keadaan = keadaanJadwal(data, k.tahun, j.bulan, hariIni);
  const dasar = { id: j.id, bulan: j.bulan, versi: j.versi };
  if (kegiatanRahasia(k) && !disiplin.lihat) {
    return {
      ...dasar,
      keadaan: keadaan === "NIHIL" ? ("SELESAI" as const) : keadaan,
      catatan: "BELUM" as const,
      mulai: null,
      selesai: null,
      hasil: "",
      hambatan: "",
      terlambat: false,
      laporan: null,
      rapat: null as RapatJadwal | null,
      berkas: [] as BerkasJadwal[],
      disamarkan: true,
    };
  }
  // Berkas etik tidak terlihat tanpa izin disiplin, jadi ada-tidaknya laporan pun tidak disebut.
  // Di kelompok lain, laporan yang terbatas tetap dihitung ada: kalau tidak, ia ditagih terus.
  const laporanTerbaca = k.perluLaporan && (k.kelompok !== "ETIK" || disiplin.lihat);
  return {
    ...dasar,
    keadaan,
    catatan: catatanPelaksanaan(data),
    mulai: data.mulai,
    selesai: data.selesai,
    hasil: j.hasil,
    hambatan: j.hambatan,
    terlambat: keadaan === "SELESAI" && terlambatDilaksanakan(data.mulai, k.tahun, j.bulan),
    laporan: laporanTerbaca ? laporanKegiatan(data, dokumen.berlaporan.has(j.id), hariIni) : null,
    rapat: (j.rapatId && dokumen.rapat.get(j.rapatId)) || null,
    berkas: [
      ...dokumen.berkas("JADWAL", j.id).map((b): BerkasJadwal => ({ ...b, dariRapat: false })),
      ...(j.rapatId ? dokumen.berkas("RAPAT", j.rapatId) : []).map((b): BerkasJadwal => ({ ...b, dariRapat: true })),
    ],
    disamarkan: false,
  };
}
export type JadwalTampil = ReturnType<typeof susunJadwal>;

export type KegiatanTampil = {
  id: string;
  kelompok: KelompokProker;
  nama: string;
  keterangan: string;
  bersyarat: boolean;
  perluLaporan: boolean;
  versi: number;
  jadwal: JadwalTampil[];
  /** Berkasnya terbatas: pembaca ini hanya melihat yang tandanya sudah dilepas, dan tidak bisa mengunggah. */
  berkasTerbatas: boolean;
  /** Boleh mengubah kegiatan ini dan pelaksanaannya (selain izin modulnya). */
  bolehUbah: boolean;
};

type DokumenTahun = {
  /** Berkas yang boleh dilihat pembacanya: ("JADWAL", id), ("RAPAT", id), ("EVALUASI", "2027-08"), ("PROKER", "2027"). */
  berkas: (tautan: "PROKER" | "JADWAL" | "EVALUASI" | "RAPAT", id: string) => BerkasTampil[];
  /** Jadwal yang sudah berlaporan, termasuk yang laporannya terbatas. */
  berlaporan: ReadonlySet<string>;
  /** Rapat yang dirujuk jadwal tahun itu, menurut ID-nya. */
  rapat: ReadonlyMap<string, RapatJadwal>;
};

async function bacaRapatJadwal(id: string[], disiplin: AksesDisiplin): Promise<DokumenTahun["rapat"]> {
  if (id.length === 0) return new Map();
  const rapat = await getAppDb().komkepRapat.findMany({ where: { id: { in: id }, dihapusAt: null } });
  return new Map(
    rapat.map((r) => {
      const terbaca = !r.terbatas || disiplin.lihat;
      return [r.id, { id: terbaca ? r.id : null, judul: terbaca ? r.judul : null, tanggal: keIso(r.tanggal)!, jamMulai: r.jamMulai, jamSelesai: r.jamSelesai }];
    }),
  );
}

async function bacaDokumenTahun(tahun: number, idRapat: string[], disiplin: AksesDisiplin): Promise<DokumenTahun> {
  const [semua, rapat] = await Promise.all([
    getAppDb().komkepDokumen.findMany({
      where: {
        dihapusAt: null,
        OR: [
          { tahun, tautan: { in: ["PROKER", "JADWAL", "EVALUASI"] } },
          { tautan: "RAPAT", tautanId: { in: idRapat } },
        ],
      },
      orderBy: [{ tanggal: "asc" }, { createdAt: "asc" }],
    }),
    bacaRapatJadwal(idRapat, disiplin),
  ]);
  const peta = Map.groupBy(
    semua.filter((d) => disiplin.lihat || !d.terbatas),
    (d) => `${d.tautan}:${d.tautanId}`,
  );
  return {
    berkas: (tautan, id) => (peta.get(`${tautan}:${id}`) ?? []).map(keBerkas),
    berlaporan: new Set(semua.filter((d) => d.tautan === "JADWAL" && d.jenis === "LAPORAN").map((d) => d.tautanId)),
    rapat,
  };
}

/** Perubahan kegiatan dan jadwal sesudah ditetapkan: hanya itu yang selalu beralasan. */
async function hitungPerubahan(tahun: number, sejak: Date | null): Promise<number> {
  if (!sejak) return 0;
  const [{ n }] = await getAppDb().$queryRaw<{ n: bigint }[]>`
    SELECT COUNT(*) AS n FROM komkep_kegiatan_log
    WHERE tahun = ${tahun} AND objek = 'KEGIATAN' AND created_at > ${sejak} AND JSON_EXTRACT(rincian, '$.alasan') IS NOT NULL`;
  return Number(n);
}

/** Satu program kerja lengkap. null = belum dibuat. */
export async function bacaProker(tahun: number, disiplin: AksesDisiplin, hariIni = tanggalHariIniWita()) {
  const p = await bacaBaris(tahun);
  if (!p) return null;
  const idRapat = p.kegiatan.flatMap((k) => k.jadwal.flatMap((j) => j.rapatId ?? []));
  const [dokumen, perubahan] = await Promise.all([bacaDokumenTahun(tahun, idRapat, disiplin), hitungPerubahan(tahun, p.ditetapkanAt)]);
  const baris = urutKelompok(p.kegiatan);
  const kegiatan = baris.map(
    (k): KegiatanTampil => ({
      id: k.id,
      kelompok: k.kelompok as KelompokProker,
      nama: k.nama,
      keterangan: k.keterangan,
      bersyarat: k.bersyarat,
      perluLaporan: k.perluLaporan,
      versi: k.versi,
      jadwal: k.jadwal.map((j) => susunJadwal(k, j, dokumen, disiplin, hariIni)),
      berkasTerbatas: k.kelompok === "ETIK" && !disiplin.lihat,
      bolehUbah: !kegiatanRahasia(k) || disiplin.ubah,
    }),
  );
  const hitung = kegiatan.flatMap((k) => k.jadwal.map((j) => ({ kelompok: k.kelompok, bulan: j.bulan, keadaan: j.keadaan })));
  const dicatat = baris.flatMap((k) => (kegiatanRahasia(k) && !disiplin.lihat ? [] : k.jadwal.map((j) => ({ bulan: j.bulan, at: j.dicatatAt }))));

  const evaluasi = SEMUA_BULAN.map((bulan) => {
    const sebulan = hitung.filter((j) => j.bulan === bulan);
    const semua = dokumen.berkas("EVALUASI", kunciBulan(tahun, bulan));
    const laporan = semua.find((b) => b.jenis === "EVALUASI") ?? null;
    return {
      bulan,
      rencana: sebulan.length,
      terlaksana: sebulan.filter((j) => terlaksana(j.keadaan)).length,
      ...laporanEvaluasi(tahun, bulan, laporan !== null, hariIni),
      laporan,
      lampiran: semua.filter((b) => b !== laporan),
      /** Kegiatan bulan itu yang baru dicatat setelah laporannya diunggah. */
      menyusul: laporan ? dicatat.filter((d) => d.bulan === bulan && d.at && d.at.toISOString() > laporan.diunggahAt).length : 0,
    };
  });

  return {
    tahun,
    hariIni,
    targetPersen: p.targetPersen,
    tanggalPenetapan: keIso(p.tanggalPenetapan),
    ditetapkan: p.ditetapkanAt ? { at: p.ditetapkanAt.toISOString(), oleh: p.ditetapkanOlehNama ?? "" } : null,
    perubahan,
    versi: p.versi,
    berkas: dokumen.berkas("PROKER", String(tahun)),
    kegiatan,
    capaian: capaianProker(hitung, tahun, hariIni),
    evaluasi,
    tugas: susunTugas(kegiatan, evaluasi),
  };
}
export type ProkerTampil = NonNullable<Awaited<ReturnType<typeof bacaProker>>>;
export type EvaluasiTampil = ProkerTampil["evaluasi"][number];

export type PilihanTahun = { tahun: number; keadaan: "BELUM" | "DRAF" | "DITETAPKAN"; kegiatan: number };

/** Tahun yang bisa dibuka: yang sudah ada, tahun berjalan, dan tahun depan. Terbaru dulu. */
export async function daftarTahun(hariIni = tanggalHariIniWita()): Promise<PilihanTahun[]> {
  const kini = Number(hariIni.slice(0, 4));
  const ada = await getAppDb().komkepProker.findMany({
    select: { tahun: true, ditetapkanAt: true, _count: { select: { kegiatan: { where: { dihapusAt: null } } } } },
  });
  const peta = new Map(ada.map((p) => [p.tahun, p]));
  const tahun = [...new Set([...peta.keys(), kini, kini + 1])].filter((t) => t >= TAHUN_PROKER_AWAL).sort((a, b) => b - a);
  return tahun.map((t) => {
    const p = peta.get(t);
    return { tahun: t, keadaan: p ? (p.ditetapkanAt ? "DITETAPKAN" : "DRAF") : "BELUM", kegiatan: p?._count.kegiatan ?? 0 };
  });
}

export type RingkasProker = {
  tahun: number;
  proker: Pick<ProkerTampil, "targetPersen" | "capaian" | "ditetapkan"> | null;
  jumlah: { bulanIni: number; terlewat: number; laporan: number; evaluasi: number };
  /** Yang belum beres di tahun sebelumnya (mis. laporan evaluasi Desember). */
  tahunLalu: number;
};

/** Kartu dashboard: angka saja. */
export async function ringkasProker(disiplin: AksesDisiplin): Promise<RingkasProker> {
  const hariIni = tanggalHariIniWita();
  const tahun = Number(hariIni.slice(0, 4));
  const [kini, lalu] = await Promise.all([bacaProker(tahun, disiplin, hariIni), bacaProker(tahun - 1, disiplin, hariIni)]);
  const hitung = (jenis: string) => kini?.tugas.filter((t) => t.jenis === jenis).length ?? 0;
  return {
    tahun,
    proker: kini && { targetPersen: kini.targetPersen, capaian: kini.capaian, ditetapkan: kini.ditetapkan },
    jumlah: { bulanIni: hitung("BULAN_INI"), terlewat: hitung("TERLEWAT"), laporan: hitung("LAPORAN"), evaluasi: hitung("EVALUASI") },
    tahunLalu: lalu?.tugas.length ?? 0,
  };
}

/* ----------------------------------------------------------------- riwayat */

export const BATAS_RIWAYAT = 200;

export const keRiwayat = (l: { id: number; aksi: string; rincian: unknown; aktorNama: string; createdAt: Date }) => ({
  id: l.id,
  ...kalimatKegiatan(l.aksi, l.rincian),
  oleh: l.aktorNama,
  at: l.createdAt.toISOString(),
});
export type RiwayatTampil = ReturnType<typeof keRiwayat>;

/** Riwayat penetapan, kegiatan, dan jadwal satu tahun. Isinya rencana, jadi tidak ada yang terbatas. */
export async function riwayatProker(tahun: number): Promise<RiwayatTampil[]> {
  const log = await getAppDb().komkepKegiatanLog.findMany({
    where: { tahun, objek: { in: ["PROKER", "KEGIATAN"] }, terbatas: false },
    orderBy: { id: "desc" },
    take: BATAS_RIWAYAT,
  });
  return log.map(keRiwayat);
}

/** Riwayat pelaksanaan satu jadwal beserta berkasnya. */
export async function riwayatJadwal(id: string, disiplin: AksesDisiplin): Promise<RiwayatTampil[]> {
  const db = getAppDb();
  const jadwal = await db.komkepProkerJadwal.findFirst({ where: { id, dihapusAt: null }, include: { kegiatan: true } });
  if (!jadwal) throw new NotFoundError("Jadwal ini tidak ada atau sudah dihapus.");
  if (kegiatanRahasia(jadwal.kegiatan) && !disiplin.lihat) return [];
  const terbatas = disiplin.lihat ? {} : { terbatas: false };
  const dokumen = await db.komkepDokumen.findMany({ where: { tautan: "JADWAL", tautanId: id, ...terbatas }, select: { id: true } });
  const log = await db.komkepKegiatanLog.findMany({
    where: { ...terbatas, OR: [{ objek: "JADWAL", objekId: id }, { objek: "DOKUMEN", objekId: { in: dokumen.map((d) => d.id) } }] },
    orderBy: { id: "desc" },
    take: BATAS_RIWAYAT,
  });
  return log.map(keRiwayat);
}
