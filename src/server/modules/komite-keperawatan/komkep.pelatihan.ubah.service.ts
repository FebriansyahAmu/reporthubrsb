import "server-only";
import { BusinessRuleError, ConflictError, NotFoundError } from "@/server/lib/errors";
import { ALASAN_MIN, PROFESI, type Profesi } from "./komkep.constants";
import { namaLengkap } from "./komkep.impor";
import { bedaIsian } from "./komkep.isian";
import type { AktorKomkep } from "./komkep.jaga";
import { kunciPelatihan, kunciPeserta } from "./komkep.kunci";
import { pilihanTahun, sesuaiProfesi } from "./komkep.pelatihan.aturan";
import { UNTUK, type Untuk } from "./komkep.pelatihan.constants";
import { isianPelatihan, isianPeserta, kelompokkanPerubahan } from "./komkep.pelatihan.isian";
import type { NilaiPelatihanBaru, NilaiPelatihanUbah, NilaiPesertaBaru, NilaiPesertaHapus, NilaiPesertaUbah } from "./komkep.pelatihan.schema";
import { PESERTA_AKTIF, tahunIniWita } from "./komkep.pelatihan.service";
import { idBaru, jalankanKegiatan, naik, pastikanVersi, salahIsi, type Tx } from "./komkep.transaksi";

/**
 * Semua perubahan kebutuhan pelatihan. Isi pelatihan dan penambahan pesertanya mengunci baris
 * pelatihannya; perubahan peserta mengunci baris pesertanya. Riwayatnya menempel pada pelatihannya
 * (objek_id), dengan tahun saat diubah.
 */

const TIDAK_ADA = "Pelatihan ini tidak ada atau sudah dihapus. Muat ulang halaman.";

/** "Ani, A.Md.Kep; Budi, S.Kep; Citra; dan 4 orang lain". Titik koma, karena gelarnya sudah memakai koma. */
function sebutkan(nama: readonly string[]): string {
  const tampil = nama.slice(0, 3).join("; ");
  return nama.length > 3 ? `${tampil}; dan ${nama.length - 3} orang lain` : tampil;
}

/** Nama yang sama dibandingkan database (tanpa huruf besar), termasuk nama lama yang belum rapi. */
async function pastikanNamaBaru(tx: Tx, nama: string, kecuali?: string): Promise<void> {
  const ada = await tx.komkepPelatihan.findFirst({ where: { nama, dihapusAt: null, ...(kecuali ? { id: { not: kecuali } } : {}) }, select: { nama: true } });
  if (ada) throw salahIsi("nama", `Sudah ada pelatihan bernama "${ada.nama}".`);
}

/* --------------------------------------------------------------- pelatihan */

export async function tambahPelatihan(d: NilaiPelatihanBaru, aktor: AktorKomkep): Promise<{ id: string }> {
  return jalankanKegiatan(aktor, async (tx, catat) => {
    await pastikanNamaBaru(tx, d.nama);
    const id = idBaru();
    await tx.komkepPelatihan.create({ data: { id, ...d } });
    await catat({ tahun: tahunIniWita(), id, aksi: "PELATIHAN_TAMBAH", rincian: { nama: d.nama } });
    return { id };
  });
}

async function ambilPelatihan(tx: Tx, id: string) {
  await kunciPelatihan(tx, id);
  const p = await tx.komkepPelatihan.findFirst({ where: { id, dihapusAt: null } });
  if (!p) throw new NotFoundError(TIDAK_ADA);
  return p;
}

export async function ubahPelatihan(id: string, { versi, ...d }: NilaiPelatihanUbah, aktor: AktorKomkep): Promise<{ versi: number; berubah: boolean }> {
  return jalankanKegiatan(aktor, async (tx, catat) => {
    const lama = await ambilPelatihan(tx, id);
    const kini = isianPelatihan(lama);
    pastikanVersi(lama, versi, kini);
    const beda = bedaIsian(kini, isianPelatihan(d));
    if (!beda) return { versi: lama.versi, berubah: false };
    if (beda.nama) await pastikanNamaBaru(tx, d.nama, id);
    if (beda.untuk) await pastikanProfesiMasihSesuai(tx, id, d.untuk);
    await tx.komkepPelatihan.update({ where: { id }, data: { ...d, ...naik } });
    await catat({ tahun: tahunIniWita(), id, aksi: "PELATIHAN_UBAH", rincian: { nama: d.nama, ubah: beda } });
    return { versi: lama.versi + 1, berubah: true };
  });
}

async function pastikanProfesiMasihSesuai(tx: Tx, id: string, untuk: Untuk): Promise<void> {
  if (untuk === "KEDUANYA") return;
  const lain = await tx.komkepPelatihanPeserta.findMany({
    where: { ...PESERTA_AKTIF, pelatihanId: id, tenaga: { dihapusAt: null, profesi: { not: untuk } } },
    distinct: ["tenagaId"],
    include: { tenaga: true },
  });
  if (lain.length > 0) {
    throw salahIsi("untuk", `Masih ada peserta ${PROFESI[lain[0].tenaga.profesi as Profesi].toLowerCase()}: ${sebutkan(lain.map((p) => namaLengkap(p.tenaga)))}.`);
  }
}

/** Hanya yang tidak punya peserta, supaya catatan siapa yang sudah dilatih tidak ikut hilang. */
export async function hapusPelatihan(id: string, versi: number, aktor: AktorKomkep): Promise<void> {
  await jalankanKegiatan(aktor, async (tx, catat) => {
    const lama = await ambilPelatihan(tx, id);
    pastikanVersi(lama, versi);
    const peserta = await tx.komkepPelatihanPeserta.count({ where: { ...PESERTA_AKTIF, pelatihanId: id } });
    if (peserta > 0) throw new BusinessRuleError(`Pelatihan ini masih punya ${peserta} peserta. Keluarkan dulu pesertanya.`);
    await tx.komkepPelatihan.update({ where: { id }, data: { dihapusAt: new Date(), ...naik } });
    await catat({ tahun: tahunIniWita(), id, aksi: "PELATIHAN_HAPUS", rincian: { nama: lama.nama } });
  });
}

/* ----------------------------------------------------------------- peserta */

function pastikanTahun(tahun: number): void {
  const pilihan = pilihanTahun(tahunIniWita());
  if (!pilihan.includes(tahun)) throw salahIsi("tahun", `Pilih tahun ${pilihan.at(-1)} sampai ${pilihan[0]}.`);
}

/** Beberapa orang sekaligus, semuanya berstatus Belum. Tersimpan seluruhnya atau tidak sama sekali. */
export async function tambahPeserta(id: string, d: NilaiPesertaBaru, aktor: AktorKomkep): Promise<{ jumlah: number }> {
  pastikanTahun(d.tahun);
  return jalankanKegiatan(aktor, async (tx, catat) => {
    const pelatihan = await ambilPelatihan(tx, id);
    const untuk = pelatihan.untuk as Untuk;
    const orang = await tx.komkepTenaga.findMany({ where: { id: { in: d.tenaga }, dihapusAt: null, statusKerja: "AKTIF" }, orderBy: { nama: "asc" } });
    if (orang.length < d.tenaga.length) throw salahIsi("tenaga", "Ada orang yang sudah tidak bertugas atau tidak ada di Data Tenaga. Muat ulang halaman.");
    const lain = orang.filter((t) => !sesuaiProfesi(untuk, t.profesi as Profesi));
    if (lain.length > 0) throw salahIsi("tenaga", `Pelatihan ini hanya untuk ${UNTUK[untuk].toLowerCase()}, tidak untuk ${sebutkan(lain.map(namaLengkap))}.`);
    const ada = await tx.komkepPelatihanPeserta.findMany({
      where: { pelatihanId: id, tahun: d.tahun, dihapusAt: null, tenagaId: { in: d.tenaga } },
      include: { tenaga: true },
    });
    if (ada.length > 0) throw salahIsi("tenaga", `Sudah terdaftar untuk ${d.tahun}: ${sebutkan(ada.map((p) => namaLengkap(p.tenaga)))}.`);
    await tx.komkepPelatihanPeserta.createMany({ data: orang.map((t) => ({ id: idBaru(), pelatihanId: id, tenagaId: t.id, tahun: d.tahun })) });
    await catat({
      tahun: tahunIniWita(),
      id,
      aksi: "PESERTA_TAMBAH",
      rincian: { ringkas: `Tahun ${d.tahun}: ${orang.map(namaLengkap).join("; ")}` },
    });
    return { jumlah: orang.length };
  });
}

/** Status, tahun, atau catatan satu atau beberapa peserta. Satu baris bentrok = tidak ada yang tersimpan. */
export async function ubahPeserta({ peserta: isi }: NilaiPesertaUbah, aktor: AktorKomkep): Promise<{ peserta: { id: string; versi: number }[]; berubah: number }> {
  return jalankanKegiatan(aktor, async (tx, catat) => {
    const id = isi.map((p) => p.id);
    await kunciPeserta(tx, id);
    const ditemukan = await tx.komkepPelatihanPeserta.findMany({ where: { ...PESERTA_AKTIF, id: { in: id } }, include: { tenaga: true } });
    const menurutId = new Map(ditemukan.map((p) => [p.id, { ...p, nama: namaLengkap(p.tenaga) }]));
    if (menurutId.size < isi.length) throw new NotFoundError("Ada peserta yang sudah dikeluarkan orang lain. Muat ulang halaman.");

    const baris = isi.map(({ id, versi, ...ubah }) => {
      const lama = menurutId.get(id)!;
      return { lama, versi, baru: { status: ubah.status ?? lama.status, tahun: ubah.tahun ?? lama.tahun, catatan: ubah.catatan ?? lama.catatan } };
    });
    if (baris.length === 1) pastikanVersi(baris[0].lama, baris[0].versi, isianPeserta(baris[0].lama));
    const bentrok = baris.filter((b) => b.lama.versi !== b.versi);
    if (bentrok.length > 0) {
      throw new ConflictError(`Baru saja diubah orang lain: ${sebutkan(bentrok.map((b) => b.lama.nama))}. Belum ada yang disimpan; periksa, lalu ulangi.`);
    }

    const berubah = baris.flatMap((b) => {
      const ubah = bedaIsian(isianPeserta(b.lama), isianPeserta(b.baru));
      return ubah ? [{ ...b, ubah }] : [];
    });
    pastikanTahunMasukAkal(berubah);
    await pastikanTidakGanda(tx, berubah);

    // Yang isinya sama ditulis dengan satu perintah: 27 orang yang ditandai Sudah = satu UPDATE.
    for (const g of Map.groupBy(berubah, (b) => JSON.stringify(b.baru)).values()) {
      await tx.komkepPelatihanPeserta.updateMany({ where: { id: { in: g.map((b) => b.lama.id) } }, data: { ...g[0].baru, ...naik } });
    }
    for (const [pelatihanId, g] of Map.groupBy(berubah, (b) => b.lama.pelatihanId)) {
      const peserta = kelompokkanPerubahan(g.map((b) => ({ nama: b.lama.nama, ubah: b.ubah })));
      await catat({ tahun: tahunIniWita(), id: pelatihanId, aksi: "PESERTA_UBAH", rincian: { peserta } });
    }
    const naikVersi = new Set(berubah.map((b) => b.lama.id));
    return { peserta: baris.map((b) => ({ id: b.lama.id, versi: b.versi + (naikVersi.has(b.lama.id) ? 1 : 0) })), berubah: berubah.length };
  });
}

type BarisBerubah = { lama: { id: string; pelatihanId: string; tenagaId: string; tahun: number; nama: string }; baru: { status: string; tahun: number } };

function pastikanTahunMasukAkal(baris: readonly BarisBerubah[]): void {
  const tahunIni = tahunIniWita();
  for (const { lama, baru } of baris) {
    // Tahun lama yang sudah di luar pilihan tidak menghalangi perubahan lainnya.
    if (baru.tahun !== lama.tahun) pastikanTahun(baru.tahun);
    if (baru.status === "SUDAH" && baru.tahun > tahunIni) throw salahIsi("tahun", `Yang sudah dilatih tidak mungkin bertahun ${baru.tahun}. Pilih tahun pelaksanaannya.`);
  }
}

/** Tahun barunya tidak boleh sama dengan baris lain orang itu di pelatihan yang sama. */
async function pastikanTidakGanda(tx: Tx, baris: readonly BarisBerubah[]): Promise<void> {
  const pindah = baris.filter((b) => b.baru.tahun !== b.lama.tahun);
  if (pindah.length === 0) return;
  const lain = await tx.komkepPelatihanPeserta.findMany({
    where: {
      dihapusAt: null,
      pelatihanId: { in: pindah.map((b) => b.lama.pelatihanId) },
      tenagaId: { in: pindah.map((b) => b.lama.tenagaId) },
      id: { notIn: pindah.map((b) => b.lama.id) },
    },
    select: { pelatihanId: true, tenagaId: true, tahun: true },
  });
  const terpakai = new Set(lain.map((p) => `${p.pelatihanId} ${p.tenagaId} ${p.tahun}`));
  for (const { lama, baru } of pindah) {
    const kunci = `${lama.pelatihanId} ${lama.tenagaId} ${baru.tahun}`;
    if (terpakai.has(kunci)) throw salahIsi("tahun", `${lama.nama} sudah tercatat di pelatihan ini untuk ${baru.tahun}.`);
    terpakai.add(kunci);
  }
}

/** Yang sudah dilatih adalah bukti, jadi mengeluarkannya wajib beralasan. */
export async function keluarkanPeserta(id: string, d: NilaiPesertaHapus, aktor: AktorKomkep): Promise<void> {
  await jalankanKegiatan(aktor, async (tx, catat) => {
    await kunciPeserta(tx, [id]);
    const lama = await tx.komkepPelatihanPeserta.findFirst({ where: { ...PESERTA_AKTIF, id }, include: { tenaga: true } });
    if (!lama) throw new NotFoundError("Peserta ini sudah dikeluarkan. Muat ulang halaman.");
    pastikanVersi(lama, d.versi);
    if (lama.status === "SUDAH" && d.alasan.length < ALASAN_MIN) throw salahIsi("alasan", `Tulis alasannya, paling sedikit ${ALASAN_MIN} huruf.`);
    await tx.komkepPelatihanPeserta.update({ where: { id }, data: { dihapusAt: new Date(), ...naik } });
    await catat({
      tahun: tahunIniWita(),
      id: lama.pelatihanId,
      aksi: "PESERTA_HAPUS",
      rincian: { nama: namaLengkap(lama.tenaga), ringkas: `tahun ${lama.tahun}`, ...(d.alasan && { alasan: d.alasan }) },
    });
  });
}
