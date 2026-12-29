import "server-only";
import type { z } from "zod";
import type { KomkepDisiplin, KomkepDokumen } from "@/generated/app/client";
import { tanggalHariIniWita } from "@/lib/format";
import { getAppDb } from "@/server/db/app.client";
import { writeAudit } from "@/server/lib/audit";
import { BusinessRuleError, NotFoundError } from "@/server/lib/errors";
import { bacaBerkas, sha256, simpanBerkas } from "@/server/lib/storage";
import { EKSTENSI, periksaLampiran, sanitasiNama } from "@/server/modules/verifikasi-klaim/paket.berkas";
import { buangBilaBatal } from "./komkep.berkas.service";
import { keDate, keIso } from "./komkep.dal";
import { keadaanTindakan, memberhentikan, ringkasDisiplin, type RingkasDisiplin } from "./komkep.disiplin.aturan";
import {
  sifatJenis,
  type JalurDisiplin,
  type JenisTindakan,
  type KategoriPelanggaran,
  type KeadaanTindakan,
  type MasaTindakan,
  type TingkatDisiplin,
} from "./komkep.disiplin.constants";
import { isianDisiplin, sebutanTindakan, type IsianDisiplin } from "./komkep.disiplin.isian";
import type { NilaiDisiplin, skemaDisiplinBaru, skemaDisiplinUbah } from "./komkep.disiplin.schema";
import { bedaIsian } from "./komkep.isian";
import type { AktorKomkep } from "./komkep.jaga";
import { kunciTenaga } from "./komkep.kunci";
import type { skemaAlasan } from "./komkep.schema";
import type { BerkasIzin } from "./komkep.tenaga.service";
import { idBaru, jalankan, naik, pastikanVersi, salahIsi, type Tx } from "./komkep.transaksi";

/**
 * Tindakan disiplin (PRD Laporan §7). Pemanggilnya wajib sudah memeriksa izin disiplin DAN izin
 * data tenaga (`ruteDisiplin`, `bolehDisiplin`): tidak ada pemeriksaan izin di sini. Riwayatnya
 * di komkep_log berawalan DISIPLIN_, yang tidak pernah dibaca untuk orang tanpa izin. Di audit_log
 * hanya tertulis ID tindakannya, bukan ID orangnya: pembacanya lebih banyak daripada pemegang izin.
 */

const AKAR = "komite-keperawatan/disiplin";
const TAUTAN = "DISIPLIN";
const TIDAK_ADA = "Tindakan ini tidak ada atau sudah dihapus. Muat ulang halaman.";

/* -------------------------------------------------------------------- baca */

export type TindakanDisiplin = {
  id: string;
  versi: number;
  jalur: JalurDisiplin;
  jenis: JenisTindakan;
  /** Nama tindakannya sebagaimana dibaca orang. */
  sebutan: string;
  tingkat: TingkatDisiplin | "";
  masa: MasaTindakan;
  kategori: KategoriPelanggaran;
  uraian: string;
  nomorSk: string;
  tanggalSk: string;
  penetap: string;
  mulai: string;
  sampai: string | null;
  keadaan: KeadaanTindakan;
  /** Keputusannya dibatalkan pejabat. `waktu` = saat ditandai, ISO. */
  dicabut: { waktu: string; alasan: string } | null;
  memberhentikan: boolean;
  surat: BerkasIzin | null;
  /** Isi formulir perbaikan. */
  isian: IsianDisiplin;
};
export type DisiplinTenaga = { tindakan: TindakanDisiplin[]; terhapus: TindakanDisiplin[] };

const waktuDari = (t: KomkepDisiplin) => ({
  masa: t.masa as MasaTindakan,
  mulai: keIso(t.mulai)!,
  sampai: keIso(t.sampai),
  dicabut: t.dicabutAt !== null,
});

const keSurat = (d: KomkepDokumen | undefined): BerkasIzin | null =>
  d
    ? {
        id: d.id,
        nama: d.nama,
        gambar: d.mime.startsWith("image/"),
        halaman: d.halaman,
        ukuran: d.ukuran,
        oleh: d.diunggahOlehNama,
        waktu: d.createdAt.toISOString(),
      }
    : null;

function keTindakan(t: KomkepDisiplin, surat: KomkepDokumen | undefined, hariIni: string): TindakanDisiplin {
  const jenis = t.jenis as JenisTindakan;
  const waktu = waktuDari(t);
  const tanggalSk = keIso(t.tanggalSk)!;
  return {
    id: t.id,
    versi: t.versi,
    jalur: t.jalur as JalurDisiplin,
    jenis,
    sebutan: sebutanTindakan(t),
    tingkat: t.tingkat as TingkatDisiplin | "",
    masa: waktu.masa,
    kategori: t.kategori as KategoriPelanggaran,
    uraian: t.uraian,
    nomorSk: t.nomorSk,
    tanggalSk,
    penetap: t.penetap,
    mulai: waktu.mulai,
    sampai: waktu.sampai,
    keadaan: keadaanTindakan(waktu, hariIni),
    dicabut: t.dicabutAt && { waktu: t.dicabutAt.toISOString(), alasan: t.alasanCabut },
    memberhentikan: memberhentikan({ jenis, jenisTeks: t.jenisTeks, masa: waktu.masa }),
    surat: keSurat(surat),
    isian: isianDisiplin({ ...t, tanggalSk, mulai: waktu.mulai, sampai: waktu.sampai }),
  };
}

/** Semua tindakan satu orang, keputusan terbaru dulu, beserta surat keputusannya. */
export async function disiplinTenaga(tenagaId: string): Promise<DisiplinTenaga> {
  const db = getAppDb();
  const baris = await db.komkepDisiplin.findMany({
    where: { tenagaId, tenaga: { dihapusAt: null } },
    orderBy: [{ tanggalSk: "desc" }, { createdAt: "desc" }],
  });
  const surat = await db.komkepDokumen.findMany({ where: { tautan: TAUTAN, tautanId: { in: baris.map((t) => t.id) }, dihapusAt: null } });
  const hariIni = tanggalHariIniWita();
  const tampil = (t: KomkepDisiplin) => keTindakan(t, surat.find((d) => d.tautanId === t.id), hariIni);
  return { tindakan: baris.filter((t) => !t.dihapusAt).map(tampil), terhapus: baris.filter((t) => t.dihapusAt).map(tampil) };
}

/** Isi kolom Disiplin tiap orang di daftar tenaga; yang belum pernah tidak ada di peta. */
export async function ringkasDisiplinSemua(hariIni: string): Promise<Map<string, RingkasDisiplin>> {
  const baris = await getAppDb().komkepDisiplin.findMany({ where: { dihapusAt: null, dicabutAt: null, tenaga: { dihapusAt: null } } });
  const hasil = new Map<string, RingkasDisiplin>();
  for (const [tenagaId, milik] of Map.groupBy(baris, (t) => t.tenagaId)) {
    const r = ringkasDisiplin(milik.map((t) => ({ ...waktuDari(t), tanggalSk: keIso(t.tanggalSk)! })), hariIni);
    if (r) hasil.set(tenagaId, r);
  }
  return hasil;
}

/* -------------------------------------------------------------------- ubah */

const kolomDisiplin = (d: NilaiDisiplin) => ({
  jalur: d.jalur,
  tingkat: d.tingkat,
  jenis: d.jenis,
  jenisTeks: d.jenisTeks,
  masa: d.masa,
  kategori: d.kategori,
  uraian: d.uraian,
  nomorSk: d.nomorSk,
  tanggalSk: keDate(d.tanggalSk),
  penetap: d.penetap,
  mulai: keDate(d.mulai),
  sampai: d.sampai ? keDate(d.sampai) : null,
});

/** Yang ditulis di riwayat supaya terbaca kelak walau tindakannya sudah diubah. */
const rincianIsi = (t: { jenis: string; jenisTeks: string; nomorSk: string }) => ({ tindakan: sebutanTindakan(t), nomor: t.nomorSk });

/** Tindakan yang belum dihapus, milik orang yang belum dihapus. */
async function cari(db: Pick<Tx, "komkepDisiplin">, id: string, dihapus = false): Promise<KomkepDisiplin> {
  const t = await db.komkepDisiplin.findFirst({ where: { id, dihapusAt: dihapus ? { not: null } : null, tenaga: { dihapusAt: null } } });
  if (!t) throw new NotFoundError(dihapus ? "Tindakan ini sudah dipulihkan atau tidak ada." : TIDAK_ADA);
  return t;
}

/** Satu keputusan hanya dicatat sekali untuk satu orang. */
async function tolakKembar(
  tx: Tx,
  tenagaId: string,
  { jenis, jenisTeks, nomorSk, tanggalSk, mulai }: Pick<KomkepDisiplin, "jenis" | "jenisTeks" | "nomorSk" | "tanggalSk" | "mulai">,
  kecuali?: string,
) {
  const kembar = await tx.komkepDisiplin.count({
    where: { tenagaId, jenis, jenisTeks, nomorSk, tanggalSk, mulai, dihapusAt: null, ...(kecuali && { id: { not: kecuali } }) },
  });
  if (kembar > 0) throw new BusinessRuleError("Tindakan ini sudah dicatat untuk orang yang sama. Muat ulang halaman untuk melihatnya.");
}

/** Aturan yang bergantung pada orangnya, hari ini, dan tindakan lain yang sudah tercatat. */
async function periksaIsian(tx: Tx, tenagaId: string, d: NilaiDisiplin, lama?: KomkepDisiplin) {
  // Hanya keputusan yang sudah ada yang dicatat (K6).
  if (d.tanggalSk > tanggalHariIniWita()) throw salahIsi("tanggalSk", "Tidak boleh setelah hari ini: yang dicatat hanya keputusan yang sudah terbit.");
  if (sifatJenis(d.jenis)?.pns && d.jenis !== lama?.jenis) {
    const { kepegawaian } = await tx.komkepTenaga.findUniqueOrThrow({ where: { id: tenagaId }, select: { kepegawaian: true } });
    if (kepegawaian !== "PNS") throw salahIsi("jenis", "Jenis ini hanya untuk PNS. Pilih Lainnya, lalu tulis tindakannya seperti di surat.");
  }
  await tolakKembar(tx, tenagaId, kolomDisiplin(d), lama?.id);
}

export async function tambahDisiplin({ tenagaId, ...d }: z.output<typeof skemaDisiplinBaru>, aktor: AktorKomkep): Promise<{ id: string }> {
  return jalankan(aktor, async (tx, catat) => {
    await kunciTenaga(tx, tenagaId);
    await periksaIsian(tx, tenagaId, d);
    const id = idBaru();
    await tx.komkepDisiplin.create({ data: { id, tenagaId, ...kolomDisiplin(d) } });
    await catat({ tenagaId, sasaran: id, aksi: "DISIPLIN_TAMBAH", rincian: { isi: rincianIsi(d) } });
    return { id };
  });
}

/** Mengunci orangnya, lalu membaca ulang tindakannya: keadaan sebelum kunci bisa sudah basi. */
async function dalamKunci<T>(
  id: string,
  aktor: AktorKomkep,
  kerja: (tx: Tx, lama: KomkepDisiplin, catat: Parameters<Parameters<typeof jalankan>[1]>[1]) => Promise<T>,
  dihapus = false,
): Promise<T> {
  const { tenagaId } = await cari(getAppDb(), id, dihapus);
  return jalankan(aktor, async (tx, catat) => {
    await kunciTenaga(tx, tenagaId);
    return kerja(tx, await cari(tx, id, dihapus), catat);
  });
}

export async function ubahDisiplin(id: string, { versi, ...d }: z.output<typeof skemaDisiplinUbah>, aktor: AktorKomkep): Promise<{ berubah: boolean }> {
  return dalamKunci(id, aktor, async (tx, lama, catat) => {
    const kini = isianDisiplin({ ...lama, tanggalSk: keIso(lama.tanggalSk)!, mulai: keIso(lama.mulai)!, sampai: keIso(lama.sampai) });
    pastikanVersi(lama, versi, kini);
    if (lama.dicabutAt) throw new BusinessRuleError("Tindakan ini sudah ditandai dicabut, jadi tidak bisa diperbaiki lagi.");
    const beda = bedaIsian(kini, isianDisiplin(d));
    if (!beda) return { berubah: false };
    await periksaIsian(tx, lama.tenagaId, d, lama);
    await tx.komkepDisiplin.update({ where: { id }, data: { ...kolomDisiplin(d), ...naik } });
    await catat({ tenagaId: lama.tenagaId, sasaran: id, aksi: "DISIPLIN_UBAH", rincian: { isi: { tindakan: sebutanTindakan(lama) }, ubah: beda } });
    return { berubah: true };
  });
}

type Alasan = z.output<typeof skemaAlasan>;

/** Keputusannya dibatalkan pejabat (mis. keberatan dikabulkan): catatannya tetap ada, tetapi tidak dihitung lagi. */
export async function cabutDisiplin(id: string, d: Alasan, aktor: AktorKomkep): Promise<void> {
  await dalamKunci(id, aktor, async (tx, lama, catat) => {
    pastikanVersi(lama, d.versi);
    if (lama.dicabutAt) throw new BusinessRuleError("Tindakan ini sudah ditandai dicabut.");
    await tx.komkepDisiplin.update({ where: { id }, data: { dicabutAt: new Date(), alasanCabut: d.alasan, ...naik } });
    await catat({ tenagaId: lama.tenagaId, sasaran: id, aksi: "DISIPLIN_CABUT", rincian: { isi: rincianIsi(lama), alasan: d.alasan } });
  });
}

/** Membatalkan tanda dicabut yang keliru. */
export async function berlakukanDisiplin(id: string, d: Alasan, aktor: AktorKomkep): Promise<void> {
  await dalamKunci(id, aktor, async (tx, lama, catat) => {
    pastikanVersi(lama, d.versi);
    if (!lama.dicabutAt) throw new BusinessRuleError("Tindakan ini tidak sedang ditandai dicabut.");
    await tx.komkepDisiplin.update({ where: { id }, data: { dicabutAt: null, alasanCabut: "", ...naik } });
    await catat({ tenagaId: lama.tenagaId, sasaran: id, aksi: "DISIPLIN_BERLAKUKAN", rincian: { isi: rincianIsi(lama), alasan: d.alasan } });
  });
}

/** Hanya untuk salah catat. Surat keputusannya ikut tidak bisa dibuka selama terhapus. */
export async function hapusDisiplin(id: string, d: Alasan, aktor: AktorKomkep): Promise<void> {
  await dalamKunci(id, aktor, async (tx, lama, catat) => {
    pastikanVersi(lama, d.versi);
    await tx.komkepDisiplin.update({ where: { id }, data: { dihapusAt: new Date(), ...naik } });
    await catat({ tenagaId: lama.tenagaId, sasaran: id, aksi: "DISIPLIN_HAPUS", rincian: { isi: rincianIsi(lama), alasan: d.alasan } });
  });
}

export async function pulihkanDisiplin(id: string, aktor: AktorKomkep): Promise<void> {
  await dalamKunci(
    id,
    aktor,
    async (tx, lama, catat) => {
      await tolakKembar(tx, lama.tenagaId, lama);
      await tx.komkepDisiplin.update({ where: { id }, data: { dihapusAt: null, ...naik } });
      await catat({ tenagaId: lama.tenagaId, sasaran: id, aksi: "DISIPLIN_PULIHKAN", rincian: { isi: rincianIsi(lama) } });
    },
    true,
  );
}

/* -------------------------------------------------------- surat keputusan */

const suratAktif = (db: Pick<Tx, "komkepDokumen">, disiplinId: string) =>
  db.komkepDokumen.findFirst({ where: { tautan: TAUTAN, tautanId: disiplinId, dihapusAt: null } });

/** Unggah atau ganti surat keputusan. Satu tindakan paling banyak satu surat; yang lama tetap tersimpan. */
export async function unggahSurat(id: string, berkas: { nama: string; isi: Uint8Array }, aktor: AktorKomkep): Promise<{ id: string; berubah: boolean }> {
  await cari(getAppDb(), id);
  const { mime, halaman } = await periksaLampiran(berkas.isi);
  const hash = sha256(berkas.isi);
  const suratId = idBaru();
  const lokasi = `${AKAR}/${id}/${suratId}.${EKSTENSI[mime]}`;
  let terpakai = false;
  // Berkas dulu, baris kemudian: baris tanpa berkas tidak pernah terlihat.
  try {
    await simpanBerkas(lokasi, berkas.isi);
    const hasil = await dalamKunci(id, aktor, async (tx, t, catat) => {
      const lama = await suratAktif(tx, id);
      if (lama?.sha256 === hash) return { id: lama.id, berubah: false };
      if (lama) await tx.komkepDokumen.update({ where: { id: lama.id }, data: { dihapusAt: new Date(), ...naik } });
      const nama = sanitasiNama(berkas.nama, mime);
      await tx.komkepDokumen.create({
        data: {
          id: suratId,
          jenis: "SK",
          judul: "Surat keputusan disiplin",
          tanggal: t.tanggalSk,
          tahun: t.tanggalSk.getUTCFullYear(),
          tautan: TAUTAN,
          tautanId: id,
          terbatas: true,
          nama,
          mime,
          ukuran: berkas.isi.byteLength,
          halaman,
          sha256: hash,
          lokasi,
          diunggahOlehId: aktor.id,
          diunggahOlehNama: aktor.nama,
        },
      });
      await catat({
        tenagaId: t.tenagaId,
        sasaran: id,
        aksi: lama ? "DISIPLIN_SURAT_GANTI" : "DISIPLIN_SURAT_UNGGAH",
        rincian: { isi: { tindakan: sebutanTindakan(t), berkas: nama } },
      });
      return { id: suratId, berubah: true };
    });
    terpakai = hasil.berubah;
    return hasil;
  } finally {
    if (!terpakai) await buangBilaBatal(lokasi, () => getAppDb().komkepDokumen.count({ where: { id: suratId } }));
  }
}

const SURAT_TIDAK_ADA = "Surat ini sudah diganti atau dihapus. Muat ulang halaman.";

/** Surat aktif beserta tindakannya; surat dari tindakan atau orang yang terhapus dianggap tidak ada. */
async function cariSurat(suratId: string): Promise<KomkepDokumen> {
  const surat = await getAppDb().komkepDokumen.findFirst({ where: { id: suratId, tautan: TAUTAN, dihapusAt: null } });
  if (!surat) throw new NotFoundError(SURAT_TIDAK_ADA);
  await cari(getAppDb(), surat.tautanId);
  return surat;
}

/** Isi surat, dicocokkan dengan sha256 saat diunggah. Setiap kali dibuka dicatat: siapa dan kapan. */
export async function bacaSurat(suratId: string, unduh: boolean, aktor: AktorKomkep): Promise<{ isi: Uint8Array; mime: string; nama: string }> {
  const surat = await cariSurat(suratId);
  const isi = await bacaBerkas(surat.lokasi);
  if (!isi) throw new NotFoundError("Berkas tidak ditemukan di penyimpanan. Hubungi admin sistem.");
  if (sha256(isi) !== surat.sha256) {
    console.error(`[komkep.disiplin] isi berkas ${surat.id} tidak cocok dengan sha256 tersimpan`);
    throw new BusinessRuleError("Isi berkas berbeda dari saat diunggah. Hubungi admin sistem.");
  }
  // Gagal mencatat = suratnya tidak diserahkan.
  const action = unduh ? "komkep.disiplin_surat_unduh" : "komkep.disiplin_surat_buka";
  await writeAudit({ actorId: aktor.id, actorName: aktor.nama, action, targetId: surat.tautanId, ip: aktor.ip }, { strict: true });
  return { isi, mime: surat.mime, nama: surat.nama };
}

/** Hanya untuk surat yang salah unggah; tindakannya sendiri tetap ada. */
export async function hapusSurat(suratId: string, alasan: string, aktor: AktorKomkep): Promise<void> {
  const { tautanId } = await cariSurat(suratId);
  await dalamKunci(tautanId, aktor, async (tx, t, catat) => {
    const surat = await suratAktif(tx, tautanId);
    if (surat?.id !== suratId) throw new NotFoundError(SURAT_TIDAK_ADA);
    await tx.komkepDokumen.update({ where: { id: suratId }, data: { dihapusAt: new Date(), ...naik } });
    await catat({
      tenagaId: t.tenagaId,
      sasaran: tautanId,
      aksi: "DISIPLIN_SURAT_HAPUS",
      rincian: { isi: { tindakan: sebutanTindakan(t), berkas: surat.nama }, alasan },
    });
  });
}
