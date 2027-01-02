import "server-only";
import type { z } from "zod";
import type { KomkepDokumen } from "@/generated/app/client";
import { tanggalHariIniWita } from "@/lib/format";
import { getAppDb } from "@/server/db/app.client";
import { writeAudit } from "@/server/lib/audit";
import { BusinessRuleError, NotFoundError } from "@/server/lib/errors";
import { bacaBerkas, sha256, simpanBerkas } from "@/server/lib/storage";
import { EKSTENSI, periksaLampiran, sanitasiNama } from "@/server/modules/verifikasi-klaim/paket.berkas";
import { buangBilaBatal } from "./komkep.berkas.service";
import { keDate, keIso } from "./komkep.dal";
import { bedaIsian } from "./komkep.isian";
import type { AksesDisiplin, AktorKegiatan } from "./komkep.jaga";
import { kunciProker, kunciRapat } from "./komkep.kunci";
import { kegiatanRahasia, NAMA_BULAN } from "./komkep.proker.aturan";
import {
  BATAS_PROKER,
  JENIS_DOKUMEN,
  JENIS_PER_TAUTAN,
  type JenisDokumen,
  type KelompokProker,
  type TautanDokumen,
} from "./komkep.proker.constants";
import { isianDokumen } from "./komkep.proker.isian";
import type { NilaiDokumenBaru, skemaDokumenUbah } from "./komkep.proker.schema";
import { DOKUMEN_TERLIHAT } from "./komkep.proker.service";
import { bisaDitetapkan } from "./komkep.rapat.aturan";
import { kelompokRapat, type Penyelenggara } from "./komkep.rapat.constants";
import { bolehKelolaRapat, rapatTerbaca } from "./komkep.rapat.service";
import type { skemaAlasan } from "./komkep.schema";
import { idBaru, jalankanKegiatan, naik, pastikanVersi, salahIsi, type Tx } from "./komkep.transaksi";

/**
 * Semua berkas komite. Isinya di STORAGE_DIR, keterangannya di `komkep_dokumen`. Satu berkas
 * punya satu asal (kegiatan, rapat, evaluasi, atau program kerja) dan tampil di sana. Yang
 * terbatas diperlakukan seperti tidak ada bagi yang tidak berizin disiplin: di daftar, jumlah,
 * dan alamat langsungnya.
 */

const AKAR = "komite-keperawatan/dokumen";

type Asal = {
  tahun: number;
  /** null = seluruh komite. */
  kelompok: KelompokProker | null;
  /** Tanda terbatas: dipaksa menyala, dipaksa mati, atau boleh dipilih pemegang izin disiplin. */
  terbatas: "SELALU" | "TIDAK" | "PILIHAN";
};

type AsalBaru = { tautan: TautanDokumen; tautanId: string };

/** Tempat asal dokumen: harus ada, belum dihapus, dan boleh diisi pengunggahnya. */
async function periksaAsal(db: Pick<Tx, "komkepProkerJadwal" | "komkepRapat">, d: AsalBaru, aktor: AktorKegiatan): Promise<Asal> {
  const hariIni = tanggalHariIniWita();
  if (d.tautan === "JADWAL") {
    const j = await db.komkepProkerJadwal.findFirst({
      where: { id: d.tautanId, dihapusAt: null, kegiatan: { dihapusAt: null } },
      include: { kegiatan: true },
    });
    if (!j) throw new NotFoundError("Jadwal kegiatan ini tidak ada atau sudah dihapus. Muat ulang halaman.");
    const kelompok = j.kegiatan.kelompok as KelompokProker;
    if (kelompok === "ETIK" && !aktor.disiplin.ubah) {
      throw new BusinessRuleError("Berkas kegiatan etik dan disiplin hanya bisa diunggah pemegang izin disiplin.");
    }
    return { tahun: j.kegiatan.tahun, kelompok, terbatas: kegiatanRahasia(j.kegiatan) ? "SELALU" : "PILIHAN" };
  }
  if (d.tautan === "RAPAT") {
    const r = await db.komkepRapat.findFirst({ where: { id: d.tautanId, dihapusAt: null } });
    if (!r || !rapatTerbaca(r, aktor.disiplin)) throw new NotFoundError("Rapat ini tidak ada. Muat ulang halaman.");
    if (!bolehKelolaRapat(r, aktor.disiplin)) throw new BusinessRuleError("Berkas rapat ini hanya bisa diunggah pemegang izin disiplin.");
    // Tahun, subkomite, dan tanda terbatasnya selalu mengikuti rapatnya (ubahRapat menyamakannya).
    return { tahun: r.tanggal.getUTCFullYear(), kelompok: kelompokRapat(r.penyelenggara as Penyelenggara), terbatas: r.terbatas ? "SELALU" : "TIDAK" };
  }
  const cocok = (d.tautan === "PROKER" ? /^(\d{4})$/ : /^(\d{4})-(0[1-9]|1[0-2])$/).exec(d.tautanId);
  if (!cocok) throw new NotFoundError("Tujuan unggahan ini tidak dikenal. Muat ulang halaman.");
  if (d.tautan === "EVALUASI" && d.tautanId >= hariIni.slice(0, 7)) {
    throw new BusinessRuleError(`Bulan ${NAMA_BULAN[Number(cocok[2]) - 1]} belum berakhir, jadi belum bisa dievaluasi.`);
  }
  return { tahun: Number(cocok[1]), kelompok: null, terbatas: "TIDAK" };
}

/** Isian yang bergantung pada asal dan izin pengunggahnya. */
function periksaIsian(d: { jenis: JenisDokumen; tanggal: string; terbatas: boolean }, tautan: TautanDokumen, aktor: AktorKegiatan) {
  const jenisBoleh: readonly JenisDokumen[] = JENIS_PER_TAUTAN[tautan];
  if (!jenisBoleh.includes(d.jenis)) throw salahIsi("jenis", `${JENIS_DOKUMEN[d.jenis]} tidak diunggah di sini.`);
  if (d.tanggal > tanggalHariIniWita()) throw salahIsi("tanggal", "Tidak boleh setelah hari ini.");
  // Tanpa izin disiplin, dokumennya akan hilang dari pandangan pengunggahnya sendiri.
  if (d.terbatas && !aktor.disiplin.ubah) throw salahIsi("terbatas", "Tanda terbatas hanya bisa dipasang pemegang izin disiplin.");
}

const nilaiTerbatas = (asal: Asal, pilihan: boolean) => asal.terbatas === "SELALU" || (asal.terbatas === "PILIHAN" && pilihan);

/**
 * Perintah pertama tiap transaksi: mengunci rapat atau program kerja asalnya, supaya unggahan dan
 * perubahan jadwal tidak saling menyalip dan berkas yang sama tidak masuk dua kali.
 */
async function kunciAsal(tx: Tx, d: { tautan: string; tautanId: string; tahun: number }): Promise<void> {
  if (d.tautan === "RAPAT") await kunciRapat(tx, d.tautanId);
  else await kunciProker(tx, d.tahun);
}

/** Unggah satu dokumen. Laporan evaluasi yang sudah ada diganti; yang lama tetap tersimpan. */
export async function unggahDokumen(
  d: NilaiDokumenBaru,
  berkas: { nama: string; isi: Uint8Array },
  aktor: AktorKegiatan,
): Promise<{ id: string; berubah: boolean }> {
  const { tautan, tautanId } = d;
  const asalAwal = await periksaAsal(getAppDb(), d, aktor);
  periksaIsian(d, tautan, aktor);
  const { mime, halaman } = await periksaLampiran(berkas.isi);
  const hash = sha256(berkas.isi);
  const id = idBaru();
  const lokasi = `${AKAR}/${asalAwal.tahun}/${id}.${EKSTENSI[mime]}`;
  let terpakai = false;
  // Berkas dulu, baris kemudian: baris tanpa berkas tidak pernah terlihat.
  try {
    await simpanBerkas(lokasi, berkas.isi);
    const hasil = await jalankanKegiatan(aktor, async (tx, catat) => {
      await kunciAsal(tx, { tautan, tautanId, tahun: asalAwal.tahun });
      const asal = await periksaAsal(tx, d, aktor);
      const setempat = await tx.komkepDokumen.findMany({ where: { tautan, tautanId, ...DOKUMEN_TERLIHAT(aktor.disiplin) } });
      const lama = d.jenis === "EVALUASI" ? setempat.find((x) => x.jenis === "EVALUASI") : undefined;
      const kembar = setempat.find((x) => x.sha256 === hash);
      if (lama && kembar === lama) return { id: lama.id, berubah: false };
      if (kembar) throw salahIsi("berkas", `Berkas yang sama sudah ada: ${JENIS_DOKUMEN[kembar.jenis as JenisDokumen]}, "${kembar.judul}".`);
      if (!lama && setempat.length >= BATAS_PROKER.dokumenPerTautan) {
        throw new BusinessRuleError(`Sudah ada ${BATAS_PROKER.dokumenPerTautan} berkas di sini. Gabungkan beberapa halaman menjadi satu PDF.`);
      }
      if (lama) await tx.komkepDokumen.update({ where: { id: lama.id }, data: { dihapusAt: new Date(), ...naik } });
      const terbatas = nilaiTerbatas(asal, d.terbatas);
      await tx.komkepDokumen.create({
        data: {
          id,
          jenis: d.jenis,
          judul: d.judul,
          nomor: d.nomor,
          tanggal: keDate(d.tanggal),
          tahun: asal.tahun,
          kelompok: asal.kelompok,
          tautan,
          tautanId,
          terbatas,
          nama: sanitasiNama(berkas.nama, mime),
          mime,
          ukuran: berkas.isi.byteLength,
          halaman,
          sha256: hash,
          lokasi,
          diunggahOlehId: aktor.id,
          diunggahOlehNama: aktor.nama,
        },
      });
      await catat({ tahun: asal.tahun, id, aksi: lama ? "DOKUMEN_GANTI" : "DOKUMEN_UNGGAH", terbatas, rincian: { jenis: d.jenis, judul: d.judul } });
      return { id, berubah: true };
    });
    terpakai = hasil.berubah;
    return hasil;
  } finally {
    if (!terpakai) await buangBilaBatal(lokasi, () => getAppDb().komkepDokumen.count({ where: { id } }));
  }
}

/** Dokumen etik dan yang bertanda terbatas, termasuk tandanya, dikelola pemegang izin disiplin. */
const bolehKelola = (d: { kelompok: string | null; terbatas: boolean }, disiplin: AksesDisiplin): boolean =>
  disiplin.ubah || (d.kelompok !== "ETIK" && !d.terbatas);
function pastikanBolehKelola(d: { kelompok: string | null; terbatas: boolean }, aktor: AktorKegiatan) {
  if (!bolehKelola(d, aktor.disiplin)) throw new BusinessRuleError("Dokumen ini dikelola pemegang izin disiplin.");
}

const TIDAK_ADA = "Dokumen ini tidak ada, sudah diganti, atau sudah dihapus. Muat ulang halaman.";

async function dokumenAktif(db: Pick<Tx, "komkepDokumen">, id: string, disiplin: AksesDisiplin): Promise<KomkepDokumen & { tautan: TautanDokumen }> {
  const d = await db.komkepDokumen.findFirst({ where: { id, ...DOKUMEN_TERLIHAT(disiplin) } });
  // Surat keputusan disiplin hanya terbuka lewat komkep.disiplin.service.ts, yang izinnya lebih ketat.
  if (!d || !(d.tautan in JENIS_PER_TAUTAN)) throw new NotFoundError(TIDAK_ADA);
  return { ...d, tautan: d.tautan as TautanDokumen };
}

/** Notula yang ditetapkan tanpa isian lengkap bertumpu pada pindaiannya: yang terakhir tidak bisa dilepas. */
async function pastikanNotulaTersisa(tx: Tx, d: KomkepDokumen) {
  if (d.tautan !== "RAPAT" || d.jenis !== "NOTULA") return;
  const r = await tx.komkepRapat.findUnique({ where: { id: d.tautanId }, include: { peserta: true, agenda: true } });
  if (!r?.ditetapkanAt || bisaDitetapkan(r, false)) return;
  const lain = await tx.komkepDokumen.count({ where: { tautan: "RAPAT", tautanId: d.tautanId, jenis: "NOTULA", dihapusAt: null, id: { not: d.id } } });
  if (lain === 0) throw new BusinessRuleError("Notula rapat ini ditetapkan dari pindaian ini. Unggah penggantinya dulu, atau buka notulanya.");
}

/** Mengubah keterangan dokumen; berkasnya sendiri tidak pernah ditimpa. */
export async function ubahDokumen(id: string, d: z.output<typeof skemaDokumenUbah>, aktor: AktorKegiatan): Promise<{ berubah: boolean }> {
  const awal = await dokumenAktif(getAppDb(), id, aktor.disiplin);
  return jalankanKegiatan(aktor, async (tx, catat) => {
    await kunciAsal(tx, awal);
    const lama = await dokumenAktif(tx, id, aktor.disiplin);
    pastikanBolehKelola(lama, aktor);
    const kini = isianDokumen({ ...lama, tanggal: keIso(lama.tanggal)! });
    pastikanVersi(lama, d.versi, kini);
    if (lama.jenis === "EVALUASI" && d.jenis !== "EVALUASI") throw salahIsi("jenis", "Jenis laporan evaluasi tidak bisa diganti.");
    if (lama.jenis !== "EVALUASI" && d.jenis === "EVALUASI") throw salahIsi("jenis", "Unggah laporan evaluasi dari tab Evaluasi bulanan.");
    const asal = await periksaAsal(tx, lama, aktor);
    periksaIsian(d, lama.tautan, aktor);
    const baru = { ...d, terbatas: nilaiTerbatas(asal, d.terbatas) };
    const beda = bedaIsian(kini, isianDokumen(baru));
    if (!beda) return { berubah: false };
    if (baru.jenis !== lama.jenis) await pastikanNotulaTersisa(tx, lama);
    await tx.komkepDokumen.update({
      where: { id },
      data: {
        jenis: baru.jenis,
        judul: baru.judul,
        nomor: baru.nomor,
        tanggal: keDate(baru.tanggal),
        tahun: asal.tahun,
        kelompok: asal.kelompok,
        terbatas: baru.terbatas,
        ...naik,
      },
    });
    await catat({ tahun: asal.tahun, id, aksi: "DOKUMEN_UBAH", terbatas: lama.terbatas || baru.terbatas, rincian: { jenis: lama.jenis, judul: lama.judul, ubah: beda } });
    return { berubah: true };
  });
}

/** Isi berkas, dicocokkan dengan sha256 saat diunggah. Unduhan dan dokumen terbatas yang dibuka dicatat. */
export async function bacaDokumen(id: string, unduh: boolean, aktor: AktorKegiatan): Promise<{ isi: Uint8Array; mime: string; nama: string }> {
  const d = await dokumenAktif(getAppDb(), id, aktor.disiplin);
  const isi = await bacaBerkas(d.lokasi);
  if (!isi) throw new NotFoundError("Berkas tidak ditemukan di penyimpanan. Hubungi admin sistem.");
  if (sha256(isi) !== d.sha256) {
    console.error(`[komkep.dokumen] isi berkas ${d.id} tidak cocok dengan sha256 tersimpan`);
    throw new BusinessRuleError("Isi berkas berbeda dari saat diunggah. Hubungi admin sistem.");
  }
  if (unduh || d.terbatas) {
    const action = unduh ? "komkep.dokumen_unduh" : "komkep.dokumen_buka_terbatas";
    await writeAudit({ actorId: aktor.id, actorName: aktor.nama, action, targetId: d.id, ip: aktor.ip });
  }
  return { isi, mime: d.mime, nama: d.nama };
}

export async function hapusDokumen(id: string, d: z.output<typeof skemaAlasan>, aktor: AktorKegiatan): Promise<void> {
  const awal = await dokumenAktif(getAppDb(), id, aktor.disiplin);
  await jalankanKegiatan(aktor, async (tx, catat) => {
    await kunciAsal(tx, awal);
    const lama = await dokumenAktif(tx, id, aktor.disiplin);
    pastikanBolehKelola(lama, aktor);
    pastikanVersi(lama, d.versi);
    await pastikanNotulaTersisa(tx, lama);
    await tx.komkepDokumen.update({ where: { id }, data: { dihapusAt: new Date(), ...naik } });
    await catat({
      tahun: lama.tahun,
      id,
      aksi: "DOKUMEN_HAPUS",
      terbatas: lama.terbatas,
      rincian: { jenis: lama.jenis, judul: lama.judul, alasan: d.alasan },
    });
  });
}

/** Mengurungkan penghapusan: dokumennya kembali ke tempat asalnya. */
export async function pulihkanDokumen(id: string, aktor: AktorKegiatan): Promise<void> {
  const cari = { where: { id, dihapusAt: { not: null }, ...(!aktor.disiplin.lihat && { terbatas: false }) } };
  const awal = await getAppDb().komkepDokumen.findFirst(cari);
  if (!awal || !(awal.tautan in JENIS_PER_TAUTAN)) throw new NotFoundError("Dokumen ini sudah dipulihkan atau tidak ada.");
  const tautan = awal.tautan as TautanDokumen;
  await jalankanKegiatan(aktor, async (tx, catat) => {
    await kunciAsal(tx, awal);
    const lama = await tx.komkepDokumen.findFirst(cari);
    if (!lama) throw new NotFoundError("Dokumen ini sudah dipulihkan atau tidak ada.");
    pastikanBolehKelola(lama, aktor);
    // Asalnya bisa sudah dihapus, tempatnya sudah diisi berkas lain, atau kegiatannya kini rahasia.
    const asal = await periksaAsal(tx, { tautan, tautanId: lama.tautanId }, aktor);
    const terbatas = nilaiTerbatas(asal, lama.terbatas);
    const setempat = await tx.komkepDokumen.findMany({ where: { tautan, tautanId: lama.tautanId, dihapusAt: null }, select: { jenis: true } });
    if (lama.jenis === "EVALUASI" && setempat.some((x) => x.jenis === "EVALUASI")) {
      throw new BusinessRuleError("Bulan itu sudah punya laporan evaluasi yang lebih baru.");
    }
    if (setempat.length >= BATAS_PROKER.dokumenPerTautan) throw new BusinessRuleError(`Di asalnya sudah ada ${BATAS_PROKER.dokumenPerTautan} berkas.`);
    await tx.komkepDokumen.update({ where: { id }, data: { dihapusAt: null, tahun: asal.tahun, kelompok: asal.kelompok, terbatas, ...naik } });
    await catat({ tahun: asal.tahun, id, aksi: "DOKUMEN_PULIHKAN", terbatas, rincian: { jenis: lama.jenis, judul: lama.judul } });
  });
}
