/**
 * Angka laporan tahunan (PRD Laporan §6.3) — fungsi murni di atas aturan yang sama dengan
 * dashboard dan daftar tenaga (`ringkas`, `keadaanRapat`, `capaianProker`), jadi angkanya
 * tidak mungkin berbeda. Layar, Excel, dan PDF semuanya membaca hasil berkas ini.
 */
import { ringkas, type RingkasanKredensial } from "./komkep.aturan";
import { KEPEGAWAIAN, PENDIDIKAN, PROFESI, type StatusKerja, type TemuanData } from "./komkep.constants";
import type { SepanjangWaktu } from "./komkep.dal";
import { hitungKomposisi, kelompokDari, type BarisKomposisi, type DataDasbor, type SaringDasbor } from "./komkep.dasbor";
import type { KeadaanOrang } from "./komkep.posisi";
import { kegiatanRahasia, SEMUA_BULAN, type Capaian } from "./komkep.proker.aturan";
import { TAHUN_PROKER_AWAL, type KelompokProker } from "./komkep.proker.constants";
import type { ProkerTampil } from "./komkep.proker.service";
import type { RapatRingkas, BarisDaftarRapat, TindakBerasal } from "./komkep.rapat.service";

/** Tahun pertama yang jumlah tenaga dan unitnya diketahui. */
export const TAHUN_POSISI_AWAL = TAHUN_PROKER_AWAL;
/** Hari data tenaga pertama kali dicatat di aplikasi. */
export const DATA_MULAI = "2026-12-17";

const awalan = (tahun: number) => `${tahun}-`;
const bulanDari = (iso: string) => Number(iso.slice(5, 7));
export const tahunDari = (iso: string): number => Number(iso.slice(0, 4));

/** Hari ini untuk tahun berjalan, 31 Desember untuk tahun yang sudah lewat. */
export const tanggalPosisi = (tahun: number, hariIni: string): string => (tahun === tahunDari(hariIni) ? hariIni : `${tahun}-12-31`);

/**
 * Keadaan 31 Desember digabung dengan SIP dan penghentiannya sampai tanggal itu. SIP yang terbit
 * sesudahnya tidak ikut; yang terbit sebelumnya tetap ikut walaupun baru dicatat kemudian.
 */
export function orangPadaPosisi(
  keadaan: readonly KeadaanOrang[],
  waktu: ReadonlyMap<string, SepanjangWaktu>,
  posisi: string,
  keTanggal: (saat: Date) => string,
): DataDasbor[] {
  return keadaan.map((k) => {
    const w = waktu.get(k.id);
    return {
      nip: w?.nip ?? null,
      gelarBelakang: w?.gelarBelakang ?? "",
      profesi: k.profesi,
      pendidikan: k.pendidikan,
      kepegawaian: k.kepegawaian,
      jabatan: k.jabatan,
      statusKerja: k.statusKerja,
      unit: k.unit,
      unitRangkap: k.unitRangkap,
      izin: (w?.izin ?? []).filter((i) => !i.terbit || i.terbit <= posisi),
      hentiSip: (w?.henti ?? []).filter((h) => h.mulai <= posisi && (!h.selesai || keTanggal(h.selesai) > posisi)),
      // Tidak memengaruhi angka mana pun di laporan.
      prosesBerjalan: false,
      orang: { id: k.id, nama: w?.nama ?? "", unit: k.unit?.nama ?? null },
    };
  });
}

/* ------------------------------------------------------------------ tenaga */

const SUDAH_KELUAR: ReadonlySet<StatusKerja> = new Set<StatusKerja>(["PINDAH", "BERHENTI", "PENSIUN"]);
/** Yang dihitung sebagai tenaga: bertugas, tugas belajar, atau cuti panjang. */
export const masihTenaga = (d: Pick<DataDasbor, "statusKerja">): boolean => !SUDAH_KELUAR.has(d.statusKerja);

export type LaporanTenaga = {
  jumlah: number;
  bertugas: number;
  /** Tercatat pindah, berhenti, atau pensiun: tidak masuk `jumlah`, tetapi dashboard menghitungnya. */
  keluar: number;
  komposisi: { profesi: BarisKomposisi[]; pendidikan: BarisKomposisi[]; kepegawaian: BarisKomposisi[]; unit: BarisKomposisi[] };
};

export function laporanTenaga(orang: readonly DataDasbor[]): LaporanTenaga {
  const tenaga = orang.filter(masihTenaga);
  const unit = [...Map.groupBy(tenaga, kelompokDari)].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], "id"));
  return {
    jumlah: tenaga.length,
    bertugas: tenaga.filter((d) => d.statusKerja === "AKTIF").length,
    keluar: orang.length - tenaga.length,
    komposisi: {
      profesi: hitungKomposisi(tenaga, (d) => d.profesi, PROFESI, Object.keys(PROFESI)),
      pendidikan: hitungKomposisi(tenaga, (d) => d.pendidikan, PENDIDIKAN, Object.keys(PENDIDIKAN)),
      kepegawaian: hitungKomposisi(tenaga, (d) => d.kepegawaian, KEPEGAWAIAN, Object.keys(KEPEGAWAIAN)),
      unit: unit.map(([nama, isi]) => ({ kode: nama, label: nama, n: isi.length })),
    },
  };
}

/* --------------------------------------------------------------------- SIP */

export type KepatuhanSip = Pick<RingkasanKredensial, "bertugas" | "sipBerlaku" | "melayaniTanpaSip" | "kelompok">;
export type BulanSip = { bulan: number; terbit: number; diperpanjang: number; belum: number };
export type LaporanSip = {
  /** null = keadaan akhir tahunnya tidak tercatat. */
  kepatuhan: KepatuhanSip | null;
  terbit: number;
  diperpanjang: number;
  belum: number;
  bulan: BulanSip[];
};
export type SipTahun = { orang: DataDasbor; nomor: string; terbit: string | null; sampai: string | null; diperpanjang: boolean };

/** SIP yang terbit dan yang berakhir di tahun itu, urut tanggalnya. Diperpanjang = ada SIP lain yang berlaku lebih lama. */
export function sipTahun(orang: readonly DataDasbor[], tahun: number): { terbit: SipTahun[]; berakhir: SipTahun[] } {
  const semua = orang.flatMap((o) => {
    const sip = o.izin.filter((i) => i.jenis === "SIP");
    return sip.map(
      (i): SipTahun => ({
        orang: o,
        nomor: i.nomor,
        terbit: i.terbit,
        sampai: i.sampai,
        diperpanjang: i.sampai !== null && sip.some((l) => l.sampai !== null && l.sampai > i.sampai!),
      }),
    );
  });
  const pada = (k: "terbit" | "sampai") => semua.filter((s) => s[k]?.startsWith(awalan(tahun))).sort((a, b) => a[k]!.localeCompare(b[k]!));
  return { terbit: pada("terbit"), berakhir: pada("sampai") };
}

/** `adaPosisi` false: SIP-nya bisa dihitung dari tanggalnya, kepatuhannya tidak. */
export function laporanSip(orang: readonly DataDasbor[], tahun: number, posisi: string, ambangBulan: number, adaPosisi: boolean): LaporanSip {
  const { terbit, berakhir } = sipTahun(orang, tahun);
  const bulan = SEMUA_BULAN.map((b): BulanSip => {
    const habis = berakhir.filter((s) => bulanDari(s.sampai!) === b);
    const diperpanjang = habis.filter((s) => s.diperpanjang).length;
    return { bulan: b, terbit: terbit.filter((s) => bulanDari(s.terbit!) === b).length, diperpanjang, belum: habis.length - diperpanjang };
  });
  const jumlah = (k: "terbit" | "diperpanjang" | "belum") => bulan.reduce((n, b) => n + b[k], 0);
  const kepatuhan = (): KepatuhanSip => {
    const { bertugas, sipBerlaku, melayaniTanpaSip, kelompok } = ringkas(orang, posisi, ambangBulan);
    return { bertugas, sipBerlaku, melayaniTanpaSip, kelompok };
  };
  return { kepatuhan: adaPosisi ? kepatuhan() : null, terbit: jumlah("terbit"), diperpanjang: jumlah("diperpanjang"), belum: jumlah("belum"), bulan };
}

/* ---------------------------------------------------------------- disiplin */

export type LaporanDisiplin = {
  tindakan: number;
  orang: number;
  berjalan: number;
  baris: { tindakan: string; jumlah: number; orang: number }[];
};

/** Tidak pernah dipecah per unit atau profesi: di kelompok kecil, angka 1 sudah menunjuk orangnya. */
export function laporanDisiplin(daftar: readonly { tenagaId: string; tindakan: string; selesai: boolean }[]): LaporanDisiplin {
  const orang = (d: readonly { tenagaId: string }[]) => new Set(d.map((t) => t.tenagaId)).size;
  const kelompok = [...Map.groupBy(daftar, (t) => t.tindakan.toLocaleLowerCase("id")).values()];
  return {
    tindakan: daftar.length,
    orang: orang(daftar),
    berjalan: daftar.filter((t) => !t.selesai).length,
    baris: kelompok
      .map((isi) => ({ tindakan: isi[0].tindakan, jumlah: isi.length, orang: orang(isi) }))
      .sort((a, b) => b.jumlah - a.jumlah || a.tindakan.localeCompare(b.tindakan, "id")),
  };
}

/* ------------------------------------------------------------------- rapat */

export type BulanRapat = { bulan: number; selesai: number; belum: number; hadir: number; diundang: number };
export type LaporanRapat = {
  /** Tidak termasuk yang dibatalkan. */
  dijadwalkan: number;
  selesai: number;
  /** Sudah lewat, hasilnya belum ditetapkan. */
  perluHasil: number;
  dibatalkan: number;
  /** Rapat terbatas yang tidak boleh dibaca pembacanya: tidak ikut dihitung di mana pun. */
  tersamar: number;
  hadir: number;
  diundang: number;
  /** Rapat selesai yang kehadirannya tidak ditandai lengkap, jadi tidak ikut dihitung. */
  tanpaKehadiran: number;
  tindak: { jumlah: number; selesai: number; terlambat: number };
  bulan: BulanRapat[];
  daftar: RapatRingkas[];
  daftarTindak: TindakBerasal[];
};

export function laporanRapat(semua: readonly BarisDaftarRapat[], tindak: readonly TindakBerasal[], tahun: number): LaporanRapat {
  const terbaca = semua.filter((r): r is RapatRingkas => !r.tersamar);
  const daftar = terbaca.filter((r) => r.keadaan !== "DIBATALKAN");
  const selesai = daftar.filter((r) => r.keadaan === "SELESAI");
  const berhadir = selesai.filter((r) => r.diundang > 0 && r.ditandai === r.diundang);
  // Yang belum selesai datang dari semua tahun; di sini hanya milik rapat tahun itu.
  const daftarTindak = tindak.filter((t) => t.rapat.tanggal.startsWith(awalan(tahun)));
  const bulan = SEMUA_BULAN.map((b): BulanRapat => {
    const sebulan = <T extends { tanggal: string }>(r: readonly T[]) => r.filter((x) => bulanDari(x.tanggal) === b);
    const beres = sebulan(selesai).length;
    return {
      bulan: b,
      selesai: beres,
      belum: sebulan(daftar).length - beres,
      hadir: sebulan(berhadir).reduce((n, r) => n + r.hadir, 0),
      diundang: sebulan(berhadir).reduce((n, r) => n + r.diundang, 0),
    };
  });
  return {
    dijadwalkan: daftar.length,
    selesai: selesai.length,
    perluHasil: daftar.filter((r) => r.keadaan === "PERLU_HASIL").length,
    dibatalkan: terbaca.length - daftar.length,
    tersamar: semua.length - terbaca.length,
    hadir: bulan.reduce((n, b) => n + b.hadir, 0),
    diundang: bulan.reduce((n, b) => n + b.diundang, 0),
    tanpaKehadiran: selesai.length - berhadir.length,
    tindak: {
      jumlah: daftarTindak.length,
      selesai: daftarTindak.filter((t) => t.keadaan === "SELESAI").length,
      terlambat: daftarTindak.filter((t) => t.keadaan === "TERLAMBAT").length,
    },
    bulan,
    daftar,
    daftarTindak,
  };
}

/* ----------------------------------------------------------- program kerja */

export type KegiatanBelum = {
  kelompok: KelompokProker;
  nama: string;
  /** Bulan yang sudah lewat tanpa catatan pelaksanaan. */
  terlewat: number[];
  /** Bulan yang diputuskan tidak dilaksanakan. */
  tidak: number[];
  hambatan: { bulan: number; teks: string }[];
  /** Menyangkut kasus etik: hambatannya hanya tampil di layar pemegang izinnya, tidak di unduhan. */
  terbatas: boolean;
};
export type LaporanProker = {
  targetPersen: number;
  ditetapkan: boolean;
  capaian: Capaian;
  kelompok: ({ kelompok: KelompokProker } & Capaian)[];
  /** Jadwal bulan ini dan sesudahnya: ikut menjadi pembagi, tetapi belum bisa disebut tidak terlaksana. */
  belumWaktunya: number;
  belum: KegiatanBelum[];
};

export function laporanProker(p: Pick<ProkerTampil, "targetPersen" | "ditetapkan" | "capaian" | "kegiatan">): LaporanProker {
  const bulan = (k: ProkerTampil["kegiatan"][number], keadaan: string) => k.jadwal.filter((j) => j.keadaan === keadaan).map((j) => j.bulan);
  return {
    targetPersen: p.targetPersen,
    ditetapkan: p.ditetapkan !== null,
    capaian: p.capaian.setahun,
    kelompok: p.capaian.kelompok.map((k) => ({ kelompok: k.kelompok, ...k.setahun })),
    belumWaktunya: p.kegiatan.flatMap((k) => k.jadwal).filter((j) => j.keadaan === "BULAN_INI" || j.keadaan === "DIRENCANAKAN").length,
    belum: p.kegiatan.flatMap((k): KegiatanBelum[] => {
      const [terlewat, tidak] = [bulan(k, "TERLEWAT"), bulan(k, "TIDAK")];
      if (terlewat.length + tidak.length === 0) return [];
      const hambatan = k.jadwal.flatMap((j) => (j.hambatan && (j.keadaan === "TERLEWAT" || j.keadaan === "TIDAK") ? [{ bulan: j.bulan, teks: j.hambatan }] : []));
      return [{ kelompok: k.kelompok, nama: k.nama, terlewat, tidak, hambatan, terbatas: kegiatanRahasia(k) }];
    }),
  };
}

/* ----------------------------------------------------------------- laporan */

export type Laporan = {
  tahun: number;
  hariIni: string;
  posisi: string;
  /** Tahun berjalan: angkanya masih bisa berubah. */
  sementara: boolean;
  /** Keadaan 31 Desember tidak sempat disalin; bagian tenaga dan kepatuhan memakai keadaan terkini. */
  perkiraan: boolean;
  /** Ada tenaga yang tercatat, sebelum disaring. false = belum ada data sama sekali. */
  adaTenaga: boolean;
  saring: SaringDasbor;
  opsiUnit: string[];
  /** null = keadaan akhir tahunnya tidak tercatat. */
  tenaga: LaporanTenaga | null;
  sip: LaporanSip;
  /** undefined = tidak disertakan (izin atau pilihan pengunduh); null = belum dicatat pada tahun itu. */
  disiplin?: LaporanDisiplin | null;
  rapat?: LaporanRapat;
  proker?: LaporanProker | null;
  /** Keadaan hari ini, juga untuk tahun yang sudah lewat. */
  temuan: Record<TemuanData, number>;
};

/** Daftar nama; hanya dibuat untuk pemegang izin mengunduh data tenaga yang memintanya. */
export type LampiranNama = { tenaga: { orang: DataDasbor; sampai: string | null; berlaku: boolean }[] | null; terbit: SipTahun[]; berakhir: SipTahun[] };
