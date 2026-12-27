import "server-only";
import { tanggalHariIniWita } from "@/lib/format";
import { hitungStatus, periksaData, type HasilStatus } from "./komkep.aturan";
import {
  AMBANG_BULAN,
  type JenisIzin,
  type JenisKelamin,
  type JenisProses,
  type Kepegawaian,
  type Pendidikan,
  type Profesi,
  type StatusKerja,
  type StatusKredensial,
  type TahapProses,
  type TemuanData,
} from "./komkep.constants";
import {
  bacaDaftar,
  bacaDetail,
  bacaLogHapus,
  bacaRiwayat,
  bacaTerhapus,
  bacaUnitPengaturan,
  bacaUnitSemua,
  hitungTerhapus,
  keIso,
} from "./komkep.dal";
import { namaLengkap } from "./komkep.impor";
import { isianTenaga, type IsianTenaga } from "./komkep.isian";
import { kalimatRiwayat, type KalimatRiwayat } from "./komkep.riwayat";

/** Data pegawai — hanya untuk pemegang `komite-keperawatan.tenaga`; penjaganya di halaman pemanggil. */

export type UnitRingkas = { id: string; nama: string; kelompok: string };
/** Unit untuk pilihan di formulir; yang tidak aktif hanya tampil bila sedang ditempati. */
export type PilihanUnit = UnitRingkas & { aktif: boolean };

export type BarisTenaga = {
  id: string;
  /** Nama lengkap dengan gelar. */
  nama: string;
  nip: string | null;
  jabatan: string;
  profesi: Profesi;
  kepegawaian: Kepegawaian;
  statusKerja: StatusKerja;
  unit: UnitRingkas | null;
  rangkap: UnitRingkas | null;
  status: StatusKredensial;
  sip: { nomor: string; terbit: string | null; sampai: string } | null;
  sisaHari: number | null;
  /** Tahap pengurusan yang sedang berjalan. */
  tahap: TahapProses | null;
  melayaniTanpaSip: boolean;
  temuan: TemuanData[];
};

export type DaftarTenaga = { hariIni: string; ambangBulan: number; unit: PilihanUnit[]; baris: BarisTenaga[] };

const keUnit = (u: UnitRingkas | null): UnitRingkas | null => u && { id: u.id, nama: u.nama, kelompok: u.kelompok };

export async function daftarTenaga(): Promise<DaftarTenaga> {
  const hariIni = tanggalHariIniWita();
  const [orang, unit] = await Promise.all([bacaDaftar(), bacaUnitSemua()]);
  return {
    hariIni,
    ambangBulan: AMBANG_BULAN,
    unit,
    baris: orang.map((o) => {
      const h = hitungStatus(o.kredensial, hariIni, AMBANG_BULAN);
      return {
        id: o.id,
        nama: namaLengkap(o),
        nip: o.nip,
        jabatan: o.jabatan,
        profesi: o.profesi as Profesi,
        kepegawaian: o.kepegawaian as Kepegawaian,
        statusKerja: o.statusKerja as StatusKerja,
        unit: keUnit(o.unit),
        rangkap: keUnit(o.unitRangkap),
        status: h.status,
        sip: h.sip?.sampai ? { nomor: h.sip.nomor, terbit: h.sip.terbit, sampai: h.sip.sampai } : null,
        sisaHari: h.sisaHari,
        tahap: (o.proses[0]?.tahap as TahapProses | undefined) ?? null,
        melayaniTanpaSip: h.melayaniTanpaSip,
        temuan: periksaData(o.kredensial),
      };
    }),
  };
}

export type BerkasIzin = {
  id: string;
  nama: string;
  gambar: boolean;
  halaman: number;
  ukuran: number;
  oleh: string;
  /** ISO. */
  waktu: string;
};
export type IzinTenaga = {
  id: string;
  versi: number;
  jenis: JenisIzin;
  nomor: string;
  penerbit: string;
  terbit: string | null;
  sampai: string | null;
  /** Scan SIP. */
  berkas: BerkasIzin | null;
};
export type ProsesTenaga = {
  id: string;
  versi: number;
  jenis: JenisProses;
  tahap: string;
  kendala: string;
  mulai: string | null;
  target: string | null;
  /** ISO; null = masih berjalan. */
  selesaiAt: string | null;
};
export type RiwayatTenaga = KalimatRiwayat & { id: number; pelaku: string; waktu: string };

export type DetailTenaga = {
  id: string;
  versi: number;
  /** Nama lengkap dengan gelar. */
  nama: string;
  /** Isi formulir ubah data. */
  isian: IsianTenaga;
  pilihanUnit: PilihanUnit[];
  nip: string | null;
  profesi: Profesi;
  pendidikan: Pendidikan;
  kepegawaian: Kepegawaian;
  golongan: string;
  jabatan: string;
  jenisKelamin: JenisKelamin | null;
  tanggalLahir: string | null;
  statusKerja: StatusKerja;
  unit: UnitRingkas | null;
  rangkap: UnitRingkas | null;
  catatan: string;
  hariIni: string;
  ambangBulan: number;
  hasil: HasilStatus;
  temuan: TemuanData[];
  /** SIP penentu status; `sipLama` = selebihnya, terbaru lebih dulu. */
  sip: IzinTenaga | null;
  sipLama: IzinTenaga[];
  str: IzinTenaga[];
  izinTerhapus: IzinTenaga[];
  proses: ProsesTenaga | null;
  prosesSelesai: ProsesTenaga[];
  riwayat: RiwayatTenaga[];
};

const BATAS_RIWAYAT = 50;

/** null = tidak ada, sudah dihapus, atau bentuk ID-nya bukan ID tenaga. */
export async function detailTenaga(id: string): Promise<DetailTenaga | null> {
  if (!/^[0-9a-z]{1,30}$/.test(id)) return null;
  const o = await bacaDetail(id);
  if (!o) return null;
  const [log, pilihanUnit] = await Promise.all([bacaRiwayat(o.id, BATAS_RIWAYAT), bacaUnitSemua()]);

  const hariIni = tanggalHariIniWita();
  const hasil = hitungStatus(o.kredensial, hariIni, AMBANG_BULAN);
  const keBerkas = (b: (typeof o.izin)[number]["berkas"][number] | undefined): BerkasIzin | null =>
    b
      ? {
          id: b.id,
          nama: b.nama,
          gambar: b.mime.startsWith("image/"),
          halaman: b.halaman,
          ukuran: b.ukuran,
          oleh: b.diunggahOlehNama,
          waktu: b.createdAt.toISOString(),
        }
      : null;
  const keIzin = (i: (typeof o.izin)[number]): IzinTenaga => ({
    id: i.id,
    versi: i.versi,
    jenis: i.jenis as JenisIzin,
    nomor: i.nomor,
    penerbit: i.penerbit,
    terbit: keIso(i.tanggalTerbit),
    sampai: keIso(i.berlakuSampai),
    berkas: keBerkas(i.berkas[0]),
  });
  const izin = o.izin.map(keIzin);
  // Urutan DB = paling akhir berlakunya lebih dulu, sama dengan `sipTerakhir`.
  const sip = izin.filter((i) => i.jenis === "SIP");
  const kini = hasil.sip ? sip.shift()! : null;
  const proses = o.proses.map((p) => ({
    id: p.id,
    versi: p.versi,
    jenis: p.jenis as JenisProses,
    tahap: p.tahap,
    kendala: p.kendala,
    mulai: keIso(p.mulai),
    target: keIso(p.target),
    selesaiAt: p.selesaiAt?.toISOString() ?? null,
  }));

  return {
    id: o.id,
    versi: o.versi,
    nama: namaLengkap(o),
    isian: isianTenaga({ ...o, tanggalLahir: keIso(o.tanggalLahir) }),
    pilihanUnit,
    nip: o.nip,
    profesi: o.profesi as Profesi,
    pendidikan: o.pendidikan as Pendidikan,
    kepegawaian: o.kepegawaian as Kepegawaian,
    golongan: o.golongan,
    jabatan: o.jabatan,
    jenisKelamin: o.jenisKelamin as JenisKelamin | null,
    tanggalLahir: keIso(o.tanggalLahir),
    statusKerja: o.statusKerja as StatusKerja,
    unit: keUnit(o.unit),
    rangkap: keUnit(o.unitRangkap),
    catatan: o.catatan,
    hariIni,
    ambangBulan: AMBANG_BULAN,
    hasil,
    temuan: periksaData(o.kredensial),
    sip: kini,
    sipLama: sip,
    str: izin.filter((i) => i.jenis === "STR"),
    izinTerhapus: o.izinTerhapus.map(keIzin),
    proses: proses.find((p) => !p.selesaiAt) ?? null,
    prosesSelesai: proses.filter((p) => p.selesaiAt),
    riwayat: log.map((l) => ({
      id: l.id,
      ...kalimatRiwayat(l.aksi, l.rincian),
      pelaku: l.aktorNama,
      waktu: l.createdAt.toISOString(),
    })),
  };
}

export type TenagaTerhapus = {
  id: string;
  nama: string;
  nip: string | null;
  jabatan: string;
  unit: string | null;
  waktu: string;
  oleh: string | null;
  keterangan: string;
};

export const jumlahTerhapus = (): Promise<number> => hitungTerhapus();

/** Orang yang dihapus beserta siapa, kapan, dan alasannya. */
export async function daftarTerhapus(): Promise<TenagaTerhapus[]> {
  const orang = await bacaTerhapus();
  const log = await bacaLogHapus(orang.map((o) => o.id));
  return orang.map((o) => {
    const l = log.get(o.id);
    return {
      id: o.id,
      nama: namaLengkap(o),
      nip: o.nip,
      jabatan: o.jabatan,
      unit: o.unit?.nama ?? null,
      waktu: o.dihapusAt!.toISOString(),
      oleh: l?.aktorNama ?? null,
      keterangan: l ? kalimatRiwayat(l.aksi, l.rincian).keterangan : "",
    };
  });
}

export type UnitPengaturan = {
  id: string;
  nama: string;
  kelompok: string;
  pelayanan: boolean;
  aktif: boolean;
  /** Orang yang unit utama atau rangkapannya di sini. */
  orang: number;
  /** Penanda versi untuk menyimpan perubahan. */
  diubahAt: string;
};

export async function daftarUnit(): Promise<UnitPengaturan[]> {
  return (await bacaUnitPengaturan()).map((u) => ({
    id: u.id,
    nama: u.nama,
    kelompok: u.kelompok,
    pelayanan: u.pelayanan,
    aktif: u.aktif,
    orang: u._count.tenaga + u._count.tenagaRangkap,
    diubahAt: u.updatedAt.toISOString(),
  }));
}
