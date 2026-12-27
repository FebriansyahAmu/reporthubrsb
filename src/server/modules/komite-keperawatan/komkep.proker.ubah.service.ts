import "server-only";
import type { z } from "zod";
import type { KomkepProker, KomkepProkerKegiatan } from "@/generated/app/client";
import { tanggalHariIniWita } from "@/lib/format";
import { getAppDb } from "@/server/db/app.client";
import { BusinessRuleError, ForbiddenError, NotFoundError } from "@/server/lib/errors";
import { keDate, keIso } from "./komkep.dal";
import { kunciNama } from "./komkep.impor";
import { bedaIsian, keTeksTanggal } from "./komkep.isian";
import type { AktorKegiatan } from "./komkep.jaga";
import { kunciProker } from "./komkep.kunci";
import { catatanPelaksanaan, kegiatanRahasia, keTeksBulan, kunciBulan, NAMA_BULAN } from "./komkep.proker.aturan";
import { BATAS_PROKER } from "./komkep.proker.constants";
import { isianKegiatan, isianPelaksanaan, isianPenetapan } from "./komkep.proker.isian";
import type {
  NilaiKegiatanBaru,
  NilaiPelaksanaan,
  skemaJadwalUbah,
  skemaKegiatanUbah,
  skemaPenetapan,
  skemaProkerBaru,
} from "./komkep.proker.schema";
import type { skemaAlasan } from "./komkep.schema";
import { idBaru, jalankanKegiatan, naik, pastikanVersi, salahIsi, type Tx } from "./komkep.transaksi";

/**
 * Semua perubahan program kerja. Baris `komkep_proker` tahunnya dikunci lebih dulu, jadi
 * perubahan jadwal, pelaksanaan, dan unggahan berkasnya tidak saling menyalip.
 */

type Bidang = Pick<NilaiKegiatanBaru, "kelompok" | "nama" | "bersyarat" | "perluLaporan" | "keterangan">;
const kolomKegiatan = (d: Bidang): Bidang => ({
  kelompok: d.kelompok,
  nama: d.nama,
  bersyarat: d.bersyarat,
  perluLaporan: d.perluLaporan,
  keterangan: d.keterangan,
});

/** Mengubah kegiatan rahasia juga membuka keadaannya, jadi butuh izin disiplin. */
function pastikanBolehRahasia(kegiatan: { kelompok: string; bersyarat: boolean }, aktor: AktorKegiatan) {
  if (kegiatanRahasia(kegiatan) && !aktor.disiplin.ubah) {
    throw new ForbiddenError("Kegiatan etik yang hanya berjalan bila terjadi kasus dikelola pemegang izin disiplin.");
  }
}

/** Sesudah ditetapkan, mengubah kegiatan atau jadwalnya wajib beralasan. */
function pastikanAlasan(p: KomkepProker, alasan: string): { alasan?: string } {
  if (p.ditetapkanAt && !alasan) throw salahIsi("alasan", "Program kerja sudah ditetapkan. Tulis alasan perubahannya.");
  return alasan ? { alasan } : {};
}

async function pastikanNama(tx: Tx, tahun: number, d: Bidang, kecuali?: string) {
  const lain = await tx.komkepProkerKegiatan.findMany({ where: { tahun, dihapusAt: null }, select: { id: true, kelompok: true, nama: true, urutan: true } });
  if (lain.some((k) => k.id !== kecuali && k.kelompok === d.kelompok && kunciNama(k.nama) === kunciNama(d.nama))) {
    throw salahIsi("nama", "Kegiatan ini sudah ada di kelompok yang sama.");
  }
  return lain;
}

/* ----------------------------------------------------------- program kerja */

/** Mulai program kerja satu tahun: kosong, atau salinan kegiatan dan bulannya dari tahun lain. */
export async function buatProker(d: z.output<typeof skemaProkerBaru>, aktor: AktorKegiatan): Promise<{ tahun: number }> {
  const { tahun, dari } = d;
  if (tahun > Number(tanggalHariIniWita().slice(0, 4)) + 1) throw new BusinessRuleError("Program kerja paling jauh dibuat untuk tahun depan.");
  if (dari === tahun) throw new BusinessRuleError("Pilih tahun lain untuk disalin.");
  return jalankanKegiatan(aktor, async (tx, catat) => {
    const { count: baru } = await tx.komkepProker.createMany({ data: [{ tahun }], skipDuplicates: true });
    const p = await kunciProker(tx, tahun);
    const isi = await tx.komkepProkerKegiatan.count({ where: { tahun, dihapusAt: null } });
    // Tahun yang masih kosong boleh diisi salinan belakangan, selama belum ditetapkan.
    if (baru === 0 && (dari === null || isi > 0)) throw new BusinessRuleError(`Program kerja ${tahun} sudah ada. Muat ulang halaman.`);
    if (p.ditetapkanAt) throw new BusinessRuleError(`Program kerja ${tahun} sudah ditetapkan. Tambahkan kegiatannya satu per satu beserta alasannya.`);
    if (dari !== null) await salinKegiatan(tx, dari, tahun);
    await catat({ tahun, id: String(tahun), aksi: "PROKER_BUAT", rincian: dari === null ? {} : { dari } });
    return { tahun };
  });
}

async function salinKegiatan(tx: Tx, dari: number, ke: number) {
  const asal = await tx.komkepProkerKegiatan.findMany({
    where: { tahun: dari, dihapusAt: null },
    include: { jadwal: { where: { dihapusAt: null }, select: { bulan: true } } },
  });
  if (asal.length === 0) throw new BusinessRuleError(`Program kerja ${dari} belum punya kegiatan untuk disalin.`);
  const p = await tx.komkepProker.findUniqueOrThrow({ where: { tahun: dari }, select: { targetPersen: true } });
  await tx.komkepProker.update({ where: { tahun: ke }, data: { targetPersen: p.targetPersen } });
  const salinan = asal.map((k) => ({ id: idBaru(), bulan: k.jadwal.map((j) => j.bulan), data: { ...kolomKegiatan(k as Bidang), urutan: k.urutan } }));
  await tx.komkepProkerKegiatan.createMany({ data: salinan.map(({ id, data }) => ({ id, tahun: ke, ...data })) });
  await tx.komkepProkerJadwal.createMany({ data: salinan.flatMap(({ id, bulan }) => bulan.map((b) => ({ id: idBaru(), kegiatanId: id, bulan: b }))) });
}

type Penetapan = z.output<typeof skemaPenetapan>;

function pastikanTanggalPenetapan(tahun: number, iso: string | null): asserts iso is string {
  if (!iso) throw salahIsi("tanggal", "Isi tanggal penetapannya.");
  if (iso > tanggalHariIniWita()) throw salahIsi("tanggal", "Tidak boleh setelah hari ini.");
  // Biasanya Januari tahun itu, kadang akhir tahun sebelumnya.
  if (iso < `${tahun - 1}-01-01` || iso > `${tahun}-12-31`) throw salahIsi("tanggal", `Periksa tahunnya: ini program kerja ${tahun}.`);
}

/** Mengunci jadwal: perubahan sesudahnya wajib beralasan. */
export async function tetapkanProker(tahun: number, d: Penetapan, aktor: AktorKegiatan): Promise<void> {
  await jalankanKegiatan(aktor, async (tx, catat) => {
    const p = await kunciProker(tx, tahun);
    if (p.ditetapkanAt) throw new BusinessRuleError("Program kerja ini sudah ditetapkan. Muat ulang halaman.");
    pastikanVersi(p, d.versi, isianPenetapan({ ...p, tanggalPenetapan: keIso(p.tanggalPenetapan) }));
    pastikanTanggalPenetapan(tahun, d.tanggal);
    if ((await tx.komkepProkerKegiatan.count({ where: { tahun, dihapusAt: null } })) === 0) {
      throw new BusinessRuleError("Isi kegiatannya dulu, baru tetapkan.");
    }
    await tx.komkepProker.update({
      where: { tahun },
      data: {
        tanggalPenetapan: keDate(d.tanggal),
        targetPersen: d.target,
        ditetapkanAt: new Date(),
        ditetapkanOlehId: aktor.id,
        ditetapkanOlehNama: aktor.nama,
        ...naik,
      },
    });
    await catat({ tahun, id: String(tahun), aksi: "PROKER_TETAPKAN", rincian: { tanggal: keTeksTanggal(d.tanggal) } });
  });
}

/** Mengubah target, dan tanggal penetapan bila sudah ditetapkan. */
export async function ubahPenetapan(tahun: number, d: Penetapan, aktor: AktorKegiatan): Promise<{ berubah: boolean }> {
  return jalankanKegiatan(aktor, async (tx, catat) => {
    const p = await kunciProker(tx, tahun);
    const kini = isianPenetapan({ ...p, tanggalPenetapan: keIso(p.tanggalPenetapan) });
    pastikanVersi(p, d.versi, kini);
    if (p.ditetapkanAt) pastikanTanggalPenetapan(tahun, d.tanggal);
    const tanggalPenetapan = p.ditetapkanAt ? d.tanggal : keIso(p.tanggalPenetapan);
    const beda = bedaIsian(kini, isianPenetapan({ tanggalPenetapan, targetPersen: d.target }));
    if (!beda) return { berubah: false };
    await tx.komkepProker.update({
      where: { tahun },
      data: { targetPersen: d.target, tanggalPenetapan: tanggalPenetapan ? keDate(tanggalPenetapan) : null, ...naik },
    });
    await catat({ tahun, id: String(tahun), aksi: "PROKER_UBAH", rincian: { ubah: beda } });
    return { berubah: true };
  });
}

/* ---------------------------------------------------------------- kegiatan */

export async function tambahKegiatan(d: NilaiKegiatanBaru, aktor: AktorKegiatan): Promise<{ id: string }> {
  return jalankanKegiatan(aktor, async (tx, catat) => {
    const p = await kunciProker(tx, d.tahun);
    pastikanBolehRahasia(d, aktor);
    const lain = await pastikanNama(tx, d.tahun, d);
    if (lain.length >= BATAS_PROKER.kegiatanPerTahun) throw new BusinessRuleError(`Paling banyak ${BATAS_PROKER.kegiatanPerTahun} kegiatan dalam setahun.`);
    const alasan = pastikanAlasan(p, d.alasan);
    const id = idBaru();
    const urutan = Math.max(0, ...lain.map((k) => k.urutan)) + 10;
    await tx.komkepProkerKegiatan.create({ data: { id, tahun: d.tahun, urutan, ...kolomKegiatan(d) } });
    await tx.komkepProkerJadwal.createMany({ data: d.bulan.map((b) => ({ id: idBaru(), kegiatanId: id, bulan: b })) });
    await catat({ tahun: d.tahun, id, aksi: "KEGIATAN_TAMBAH", rincian: { nama: d.nama, bulan: keTeksBulan(d.bulan), ...alasan } });
    return { id };
  });
}

/** Kegiatan beserta jadwal aktifnya, dan jadwal mana yang sudah punya catatan, rapat, atau berkas. */
async function kegiatanTerkunci(tx: Tx, where: { id: string } | { id: { in: string[] }; tahun: number }) {
  const kegiatan = await tx.komkepProkerKegiatan.findMany({
    where: { ...where, dihapusAt: null },
    include: { jadwal: { where: { dihapusAt: null }, orderBy: { bulan: "asc" } } },
  });
  const berkas = await tx.komkepDokumen.findMany({
    where: { tautan: "JADWAL", tautanId: { in: kegiatan.flatMap((k) => k.jadwal.map((j) => j.id)) }, dihapusAt: null },
    select: { tautanId: true },
  });
  const berberkas = new Set(berkas.map((b) => b.tautanId));
  return kegiatan.map((k) => ({
    ...k,
    terisi: k.jadwal.filter(
      (j) => j.hasil || j.hambatan || j.rapatId || berberkas.has(j.id) || catatanPelaksanaan({ ...j, mulai: keIso(j.mulai), selesai: null }) !== "BELUM",
    ),
  }));
}
type KegiatanTerkunci = Awaited<ReturnType<typeof kegiatanTerkunci>>[number];

const TERISI = "sudah punya catatan pelaksanaan, rapat, atau berkas";

/** Menyamakan bulan satu kegiatan. Jadwal yang sudah berisi tidak bisa dihilangkan. */
async function gantiBulan(tx: Tx, k: KegiatanTerkunci, bulan: readonly number[], kolomGalat: string) {
  const hilang = k.jadwal.filter((j) => !bulan.includes(j.bulan));
  const berisi = k.terisi.find((j) => hilang.includes(j));
  if (berisi) throw salahIsi(kolomGalat, `Jadwal ${NAMA_BULAN[berisi.bulan - 1]} (${k.nama}) ${TERISI}, jadi tidak bisa dihapus.`);
  if (hilang.length > 0) {
    await tx.komkepProkerJadwal.updateMany({ where: { id: { in: hilang.map((j) => j.id) } }, data: { dihapusAt: new Date(), ...naik } });
  }
  const tambahan = bulan.filter((b) => !k.jadwal.some((j) => j.bulan === b));
  await tx.komkepProkerJadwal.createMany({ data: tambahan.map((b) => ({ id: idBaru(), kegiatanId: k.id, bulan: b })) });
}

const bulanDari = (k: { jadwal: { bulan: number }[] }) => k.jadwal.map((j) => j.bulan);

async function tahunKegiatan(id: string): Promise<number> {
  const k = await getAppDb().komkepProkerKegiatan.findFirst({ where: { id, dihapusAt: null }, select: { tahun: true } });
  if (!k) throw new NotFoundError("Kegiatan ini tidak ada atau sudah dihapus.");
  return k.tahun;
}
async function ambilKegiatan(tx: Tx, id: string): Promise<KegiatanTerkunci> {
  const [k] = await kegiatanTerkunci(tx, { id });
  if (!k) throw new NotFoundError("Kegiatan ini baru saja dihapus.");
  return k;
}

export async function ubahKegiatan(id: string, d: z.output<typeof skemaKegiatanUbah>, aktor: AktorKegiatan): Promise<{ berubah: boolean }> {
  const tahun = await tahunKegiatan(id);
  return jalankanKegiatan(aktor, async (tx, catat) => {
    const p = await kunciProker(tx, tahun);
    const lama = await ambilKegiatan(tx, id);
    pastikanBolehRahasia(lama, aktor);
    pastikanBolehRahasia(d, aktor);
    const kini = isianKegiatan(lama, bulanDari(lama));
    pastikanVersi(lama, d.versi, { ...kini, alasan: "" });
    const beda = bedaIsian(kini, isianKegiatan(d, d.bulan));
    if (!beda) return { berubah: false };
    // Kelompok dan "bila terjadi" menentukan siapa yang boleh melihat catatan dan berkasnya.
    if ((beda.kelompok || beda.bersyarat) && lama.terisi.length > 0) {
      throw salahIsi(beda.kelompok ? "kelompok" : "bersyarat", `Tidak bisa diganti: kegiatan ini ${TERISI}.`);
    }
    await pastikanNama(tx, tahun, d, id);
    const alasan = beda.nama || beda.kelompok || beda.bersyarat || beda.bulan ? pastikanAlasan(p, d.alasan) : {};
    if (beda.bulan) await gantiBulan(tx, lama, d.bulan, "bulan");
    await tx.komkepProkerKegiatan.update({ where: { id }, data: { ...kolomKegiatan(d), ...naik } });
    await catat({ tahun, id, aksi: "KEGIATAN_UBAH", rincian: { nama: lama.nama, ubah: beda, ...alasan } });
    return { berubah: true };
  });
}

/** Mode "Atur jadwal": bulan beberapa kegiatan sekaligus, semuanya atau tidak sama sekali. */
export async function ubahJadwal(tahun: number, d: z.output<typeof skemaJadwalUbah>, aktor: AktorKegiatan): Promise<{ berubah: number }> {
  return jalankanKegiatan(aktor, async (tx, catat) => {
    const p = await kunciProker(tx, tahun);
    const semua = new Map((await kegiatanTerkunci(tx, { tahun, id: { in: d.kegiatan.map((k) => k.id) } })).map((k) => [k.id, k]));
    let berubah = 0;
    for (const { id, versi, bulan } of d.kegiatan) {
      const lama = semua.get(id);
      if (!lama) throw new NotFoundError("Salah satu kegiatan baru saja dihapus orang lain. Muat ulang halaman.");
      // Kegiatan yang sama dua kali dalam satu kiriman: yang kedua dihitung dari keadaan yang sudah basi.
      semua.delete(id);
      pastikanBolehRahasia(lama, aktor);
      pastikanVersi(lama, versi);
      const [dari, ke] = [keTeksBulan(bulanDari(lama)), keTeksBulan(bulan)];
      if (dari === ke) continue;
      const alasan = pastikanAlasan(p, d.alasan);
      await gantiBulan(tx, lama, bulan, "kegiatan");
      await tx.komkepProkerKegiatan.update({ where: { id }, data: naik });
      await catat({ tahun, id, aksi: "KEGIATAN_UBAH", rincian: { nama: lama.nama, ubah: { bulan: [dari, ke] }, ...alasan } });
      berubah++;
    }
    return { berubah };
  });
}

export async function hapusKegiatan(id: string, d: z.output<typeof skemaAlasan>, aktor: AktorKegiatan): Promise<void> {
  const tahun = await tahunKegiatan(id);
  await jalankanKegiatan(aktor, async (tx, catat) => {
    await kunciProker(tx, tahun);
    const k = await ambilKegiatan(tx, id);
    pastikanBolehRahasia(k, aktor);
    pastikanVersi(k, d.versi);
    if (k.terisi.length > 0) throw new BusinessRuleError(`Kegiatan ini ${TERISI}, jadi tidak bisa dihapus. Tandai jadwalnya "Tidak dilaksanakan".`);
    const dihapusAt = new Date();
    await tx.komkepProkerJadwal.updateMany({ where: { kegiatanId: id, dihapusAt: null }, data: { dihapusAt, ...naik } });
    await tx.komkepProkerKegiatan.update({ where: { id }, data: { dihapusAt, ...naik } });
    await catat({ tahun, id, aksi: "KEGIATAN_HAPUS", rincian: { nama: k.nama, bulan: keTeksBulan(bulanDari(k)), alasan: d.alasan } });
  });
}

/* ------------------------------------------------------------- pelaksanaan */

function pastikanPelaksanaan(k: KomkepProkerKegiatan, bulan: number, d: NilaiPelaksanaan) {
  const hariIni = tanggalHariIniWita();
  if (d.catatan === "NIHIL") {
    if (!k.bersyarat) throw salahIsi("catatan", "Nihil hanya untuk kegiatan yang berjalan bila terjadi kasus.");
    if (kunciBulan(k.tahun, bulan) > hariIni.slice(0, 7)) throw salahIsi("catatan", `Bulan ${NAMA_BULAN[bulan - 1]} belum tiba.`);
  }
  if (d.mulai) {
    if (d.mulai > hariIni) throw salahIsi("mulai", "Tidak boleh setelah hari ini.");
    if (!d.mulai.startsWith(String(k.tahun))) throw salahIsi("mulai", `Tanggalnya harus di tahun ${k.tahun}, tahun program kerjanya.`);
  }
  if (d.selesai && d.selesai > hariIni) throw salahIsi("selesai", "Tidak boleh setelah hari ini.");
}

/** Mencatat, memperbaiki, atau mengosongkan pelaksanaan satu jadwal. */
export async function catatPelaksanaan(id: string, d: NilaiPelaksanaan, aktor: AktorKegiatan): Promise<{ berubah: boolean }> {
  const cari = { where: { id, dihapusAt: null, kegiatan: { dihapusAt: null } }, include: { kegiatan: true } };
  const tidakAda = () => new NotFoundError("Jadwal ini tidak ada atau sudah dihapus.");
  const awal = await getAppDb().komkepProkerJadwal.findFirst(cari);
  if (!awal) throw tidakAda();
  const { tahun } = awal.kegiatan;
  return jalankanKegiatan(aktor, async (tx, catat) => {
    await kunciProker(tx, tahun);
    const lama = await tx.komkepProkerJadwal.findFirst(cari);
    if (!lama) throw tidakAda();
    pastikanBolehRahasia(lama.kegiatan, aktor);
    const kini = isianPelaksanaan({ ...lama, mulai: keIso(lama.mulai), selesai: keIso(lama.selesai) });
    pastikanVersi(lama, d.versi, kini);
    const baru = {
      mulai: d.mulai,
      selesai: d.selesai === d.mulai ? null : d.selesai,
      nihil: d.catatan === "NIHIL",
      tidakDilaksanakan: d.catatan === "TIDAK",
      hasil: d.hasil,
      hambatan: d.hambatan,
    };
    const beda = bedaIsian(kini, isianPelaksanaan(baru));
    if (!beda) return { berubah: false };
    if (lama.rapatId && (baru.nihil || baru.tidakDilaksanakan)) {
      throw salahIsi("catatan", "Jadwal ini terhubung ke rapat. Lepaskan dulu hubungannya dari halaman rapatnya.");
    }
    pastikanPelaksanaan(lama.kegiatan, lama.bulan, d);
    await tx.komkepProkerJadwal.update({
      where: { id },
      data: {
        ...baru,
        mulai: baru.mulai ? keDate(baru.mulai) : null,
        selesai: baru.selesai ? keDate(baru.selesai) : null,
        // Memperbaiki catatan tidak menjadikannya "baru dicatat".
        ...(beda.catatan && { dicatatAt: d.catatan === "BELUM" ? null : new Date() }),
        ...naik,
      },
    });
    await catat({ tahun, id, aksi: "JADWAL_CATAT", terbatas: kegiatanRahasia(lama.kegiatan), rincian: { ubah: beda } });
    return { berubah: true };
  });
}
