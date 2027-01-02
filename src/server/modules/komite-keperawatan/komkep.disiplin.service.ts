import "server-only";
import type { z } from "zod";
import type { KomkepDisiplin, KomkepDokumen, KomkepSuratPeringatan } from "@/generated/app/client";
import { tanggalHariIniWita } from "@/lib/format";
import { getAppDb } from "@/server/db/app.client";
import { writeAudit } from "@/server/lib/audit";
import { BusinessRuleError, NotFoundError } from "@/server/lib/errors";
import { bacaBerkas, sha256, simpanBerkas } from "@/server/lib/storage";
import { EKSTENSI, periksaLampiran, sanitasiNama } from "@/server/modules/verifikasi-klaim/paket.berkas";
import { buangBilaBatal } from "./komkep.berkas.service";
import { keDate, keIso } from "./komkep.dal";
import type { HentiSip } from "./komkep.aturan";
import { hentiDari, memberhentikan, ringkasDisiplin, type RingkasDisiplin } from "./komkep.disiplin.aturan";
import type { IsianDisiplin } from "./komkep.disiplin.constants";
import type { NilaiDisiplin, skemaDisiplinBaru, skemaDisiplinUbah } from "./komkep.disiplin.schema";
import { bedaIsian } from "./komkep.isian";
import type { AktorKomkep } from "./komkep.jaga";
import { kunciTenaga } from "./komkep.kunci";
import { teksJam } from "./komkep.rapat.aturan";
import type { skemaAlasan } from "./komkep.schema";
import { isianSp2, nomorSp2, type NilaiSp2 } from "./komkep.sp2";
import { bacaSp2, nilaiSp2, penandatanganSp2, simpanSp2, sp2Milik, tandaiSp2, type PersiapanSp2 } from "./komkep.sp2.service";
import type { BerkasIzin } from "./komkep.tenaga.service";
import { tanggalBerhari } from "./komkep.teks";
import { idBaru, jalankan, naik, pastikanVersi, type Tx } from "./komkep.transaksi";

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

export type TindakanDisiplin = IsianDisiplin & {
  id: string;
  versi: number;
  /** Hari pencatatannya. */
  tanggal: string;
  /** Sudah berakhir atau tidak berlaku lagi. `waktu` = saat ditandai, ISO. */
  selesai: { waktu: string; alasan: string } | null;
  /** Izin yang dihentikannya selama belum selesai. */
  henti: HentiSip["sebab"] | "";
  memberhentikan: boolean;
  /** Surat SP-2 yang disusun aplikasi. */
  sp2: { nomor: string; hadap: string } | null;
  /** Berkas yang diunggah: surat keputusan, atau pindaian SP-2 yang sudah ditandatangani. */
  surat: BerkasIzin | null;
};
export type DisiplinTenaga = { tindakan: TindakanDisiplin[]; terhapus: TindakanDisiplin[]; persiapanSp2: PersiapanSp2 };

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

const isianDari = ({ tindakan, keterangan }: NilaiDisiplin, sp2: NilaiSp2 | null): IsianDisiplin => ({ tindakan, keterangan, ...isianSp2(sp2) });

const ringkasSp2 = (s: NilaiSp2, tanggal: string) => ({
  nomor: nomorSp2(s.urut, tanggal),
  hadap: `${tanggalBerhari(s.hadapTanggal)}, ${teksJam(s.hadapJam)} WITA, ${s.hadapTempat}`,
});

const keTindakan = (t: KomkepDisiplin, sp2: NilaiSp2 | null, surat: KomkepDokumen | undefined): TindakanDisiplin => ({
  id: t.id,
  versi: t.versi,
  ...isianDari(t, sp2),
  tanggal: keIso(t.tanggal)!,
  selesai: t.selesaiAt && { waktu: t.selesaiAt.toISOString(), alasan: t.alasanSelesai },
  henti: t.henti as TindakanDisiplin["henti"],
  memberhentikan: memberhentikan(t.tindakan),
  sp2: sp2 && ringkasSp2(sp2, keIso(t.tanggal)!),
  surat: keSurat(surat),
});

/** Semua tindakan satu orang, terbaru dulu, beserta surat-suratnya. */
export async function disiplinTenaga(tenagaId: string): Promise<DisiplinTenaga> {
  const db = getAppDb();
  const baris = await db.komkepDisiplin.findMany({
    where: { tenagaId, tenaga: { dihapusAt: null } },
    orderBy: [{ tanggal: "desc" }, { createdAt: "desc" }],
  });
  const id = baris.map((t) => t.id);
  const [surat, sp2] = await Promise.all([db.komkepDokumen.findMany({ where: { tautan: TAUTAN, tautanId: { in: id }, dihapusAt: null } }), bacaSp2(id)]);
  const tampil = (t: KomkepDisiplin) => {
    const s = sp2.surat.find((x) => x.disiplinId === t.id);
    return keTindakan(t, s ? nilaiSp2(s) : null, surat.find((d) => d.tautanId === t.id));
  };
  return { tindakan: baris.filter((t) => !t.dihapusAt).map(tampil), terhapus: baris.filter((t) => t.dihapusAt).map(tampil), persiapanSp2: sp2.persiapan };
}

/** Isi kolom Disiplin tiap orang di daftar tenaga; yang belum pernah tidak ada di peta. */
export async function ringkasDisiplinSemua(): Promise<Map<string, RingkasDisiplin>> {
  const baris = await getAppDb().komkepDisiplin.findMany({
    where: { dihapusAt: null, tenaga: { dihapusAt: null } },
    select: { tenagaId: true, tanggal: true, selesaiAt: true },
  });
  const hasil = new Map<string, RingkasDisiplin>();
  for (const [tenagaId, milik] of Map.groupBy(baris, (t) => t.tenagaId)) {
    const r = ringkasDisiplin(milik.map((t) => ({ tanggal: keIso(t.tanggal)!, selesai: t.selesaiAt !== null })));
    if (r) hasil.set(tenagaId, r);
  }
  return hasil;
}

/* -------------------------------------------------------------------- ubah */

const kolomDisiplin = ({ tindakan, keterangan }: NilaiDisiplin) => ({ tindakan, keterangan, henti: hentiDari(tindakan) });

/** Yang ditulis di riwayat supaya terbaca kelak walau tindakannya sudah diubah. */
const rincianIsi = ({ tindakan }: { tindakan: string }) => ({ tindakan });
/** Nama dan NIP penandatangan di surat yang sudah ada. */
const ttdDari = ({ etikNama, etikNip, ketuaNama, ketuaNip }: KomkepSuratPeringatan) => ({ etikNama, etikNip, ketuaNama, ketuaNip });

/** Tindakan yang belum dihapus, milik orang yang belum dihapus. */
async function cari(db: Pick<Tx, "komkepDisiplin">, id: string, dihapus = false): Promise<KomkepDisiplin> {
  const t = await db.komkepDisiplin.findFirst({ where: { id, dihapusAt: dihapus ? { not: null } : null, tenaga: { dihapusAt: null } } });
  if (!t) throw new NotFoundError(dihapus ? "Tindakan ini sudah dipulihkan atau tidak ada." : TIDAK_ADA);
  return t;
}

/** Catatan yang persis sama pada hari yang sama hampir pasti terkirim dua kali. */
async function tolakKembar(tx: Tx, { tenagaId, tindakan, keterangan, tanggal, id }: Pick<KomkepDisiplin, "tenagaId" | "tindakan" | "keterangan" | "tanggal" | "id">) {
  const kembar = await tx.komkepDisiplin.count({ where: { tenagaId, tindakan, keterangan, tanggal, dihapusAt: null, id: { not: id } } });
  if (kembar > 0) throw new BusinessRuleError("Tindakan ini sudah dicatat untuk orang yang sama. Muat ulang halaman untuk melihatnya.");
}

export async function tambahDisiplin({ tenagaId, sp2, tahunFormulir, ...d }: z.output<typeof skemaDisiplinBaru>, aktor: AktorKomkep): Promise<{ id: string }> {
  const ttd = await penandatanganSp2();
  return jalankan(aktor, async (tx, catat) => {
    await kunciTenaga(tx, tenagaId);
    const id = idBaru();
    const baru = { id, tenagaId, tanggal: keDate(tanggalHariIniWita()), ...kolomDisiplin(d) };
    await tolakKembar(tx, baru);
    await tx.komkepDisiplin.create({ data: baru });
    if (sp2) await simpanSp2(tx, baru, sp2, ttd, tahunFormulir);
    await catat({ tenagaId, sasaran: id, aksi: "DISIPLIN_TAMBAH", rincian: { isi: { ...rincianIsi(d), ...(sp2 && { nomor: nomorSp2(sp2.urut, keIso(baru.tanggal)!) }) } } });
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

export async function ubahDisiplin(id: string, { versi, sp2, ...d }: z.output<typeof skemaDisiplinUbah>, aktor: AktorKomkep): Promise<{ berubah: boolean }> {
  const ttd = await penandatanganSp2();
  return dalamKunci(id, aktor, async (tx, lama, catat) => {
    const suratLama = await sp2Milik(tx, id);
    const kini = isianDari(lama, suratLama && nilaiSp2(suratLama));
    pastikanVersi(lama, versi, kini);
    const bedaIsi = bedaIsian(kini, isianDari(d, sp2));
    // Surat yang disimpan ulang ikut memakai penandatangan yang sekarang.
    const bedaTtd = suratLama && sp2 && bedaIsian(ttdDari(suratLama), ttd);
    if (!bedaIsi && !bedaTtd) return { berubah: false };
    await tolakKembar(tx, { ...lama, ...d });
    await tx.komkepDisiplin.update({ where: { id }, data: { ...kolomDisiplin(d), ...naik } });
    if (sp2 || suratLama) await simpanSp2(tx, lama, sp2, ttd);
    await catat({ tenagaId: lama.tenagaId, sasaran: id, aksi: "DISIPLIN_UBAH", rincian: { isi: rincianIsi(lama), ubah: { ...bedaIsi, ...bedaTtd } } });
    return { berubah: true };
  });
}

type Alasan = z.output<typeof skemaAlasan>;

/** Masanya habis: sorotan dan pengaruhnya pada SIP berhenti, tetapi orangnya tetap terhitung pernah mendapat tindakan. */
export async function selesaikanDisiplin(id: string, d: Alasan, aktor: AktorKomkep): Promise<void> {
  await dalamKunci(id, aktor, async (tx, lama, catat) => {
    pastikanVersi(lama, d.versi);
    if (lama.selesaiAt) throw new BusinessRuleError("Tindakan ini sudah ditandai selesai.");
    await tx.komkepDisiplin.update({ where: { id }, data: { selesaiAt: new Date(), alasanSelesai: d.alasan, ...naik } });
    await catat({ tenagaId: lama.tenagaId, sasaran: id, aksi: "DISIPLIN_SELESAI", rincian: { isi: rincianIsi(lama), alasan: d.alasan } });
  });
}

/** Membatalkan tanda selesai yang keliru. */
export async function lanjutkanDisiplin(id: string, d: Alasan, aktor: AktorKomkep): Promise<void> {
  await dalamKunci(id, aktor, async (tx, lama, catat) => {
    pastikanVersi(lama, d.versi);
    if (!lama.selesaiAt) throw new BusinessRuleError("Tindakan ini belum ditandai selesai.");
    await tx.komkepDisiplin.update({ where: { id }, data: { selesaiAt: null, alasanSelesai: "", ...naik } });
    await catat({ tenagaId: lama.tenagaId, sasaran: id, aksi: "DISIPLIN_LANJUTKAN", rincian: { isi: rincianIsi(lama), alasan: d.alasan } });
  });
}

/** Salah catat, atau keputusannya dibatalkan. Suratnya ikut tidak bisa dibuka selama terhapus, dan nomornya boleh dipakai lagi. */
export async function hapusDisiplin(id: string, d: Alasan, aktor: AktorKomkep): Promise<void> {
  await dalamKunci(id, aktor, async (tx, lama, catat) => {
    pastikanVersi(lama, d.versi);
    const dihapusAt = new Date();
    await tx.komkepDisiplin.update({ where: { id }, data: { dihapusAt, ...naik } });
    await tandaiSp2(tx, lama, dihapusAt);
    await catat({ tenagaId: lama.tenagaId, sasaran: id, aksi: "DISIPLIN_HAPUS", rincian: { isi: rincianIsi(lama), alasan: d.alasan } });
  });
}

export async function pulihkanDisiplin(id: string, aktor: AktorKomkep): Promise<void> {
  await dalamKunci(
    id,
    aktor,
    async (tx, lama, catat) => {
      await tolakKembar(tx, lama);
      await tandaiSp2(tx, lama, null);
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
          tanggal: t.tanggal,
          tahun: t.tanggal.getUTCFullYear(),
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
        rincian: { isi: { ...rincianIsi(t), berkas: nama } },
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
      rincian: { isi: { ...rincianIsi(t), berkas: surat.nama }, alasan },
    });
  });
}
