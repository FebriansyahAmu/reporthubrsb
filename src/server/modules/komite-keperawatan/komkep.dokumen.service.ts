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
import { antrekanPenambahan, kunciDokumen, kunciProker, kunciRapat } from "./komkep.kunci";
import { kegiatanRahasia, NAMA_BULAN } from "./komkep.proker.aturan";
import {
  BATAS_PROKER,
  JENIS_DOKUMEN,
  JENIS_PER_TAUTAN,
  TAHUN_PROKER_AWAL,
  type JenisDokumen,
  type KelompokProker,
  type TautanDokumen,
} from "./komkep.proker.constants";
import { isianDokumen } from "./komkep.proker.isian";
import type { NilaiDokumenBaru, skemaDokumenUbah } from "./komkep.proker.schema";
import { DOKUMEN_TERLIHAT, keBerkas, type BerkasTampil } from "./komkep.proker.service";
import { bisaDitetapkan } from "./komkep.rapat.aturan";
import { kelompokRapat, type Penyelenggara } from "./komkep.rapat.constants";
import { bolehKelolaRapat, rapatTerbaca } from "./komkep.rapat.service";
import type { skemaAlasan } from "./komkep.schema";
import { idBaru, jalankanKegiatan, naik, pastikanVersi, salahIsi, type Tx } from "./komkep.transaksi";

/**
 * Semua berkas komite. Isinya di STORAGE_DIR, keterangannya di `komkep_dokumen`. Satu berkas
 * punya satu asal (kegiatan, rapat, evaluasi, program kerja, atau berdiri sendiri) dan tampil di
 * sana sekaligus di halaman Dokumen. Yang terbatas diperlakukan seperti tidak ada bagi yang
 * tidak berizin disiplin: di daftar, pencarian, jumlah, dan alamat langsungnya.
 */

const AKAR = "komite-keperawatan/dokumen";

type Asal = {
  tahun: number;
  /** null = mengikuti pilihan pengguna (dokumen yang berdiri sendiri). */
  kelompok: KelompokProker | null;
  /** Tanda terbatas: dipaksa menyala, dipaksa mati, atau boleh dipilih pemegang izin disiplin. */
  terbatas: "SELALU" | "TIDAK" | "PILIHAN";
};

type AsalBaru = { tautan: TautanDokumen; tautanId: string; tanggal: string; kelompok: KelompokProker | null };

/** Tempat asal dokumen: harus ada, belum dihapus, dan boleh diisi pengunggahnya. */
async function periksaAsal(db: Pick<Tx, "komkepProkerJadwal" | "komkepRapat">, d: AsalBaru, aktor: AktorKegiatan): Promise<Asal> {
  const hariIni = tanggalHariIniWita();
  if (d.tautan === "") {
    const tahun = Number(d.tanggal.slice(0, 4));
    return { tahun, kelompok: d.kelompok, terbatas: "PILIHAN" };
  }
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
function periksaIsian(d: { jenis: JenisDokumen; tanggal: string; terbatas: boolean }, tautan: TautanDokumen, asal: Asal, aktor: AktorKegiatan) {
  const jenisBoleh: readonly JenisDokumen[] = JENIS_PER_TAUTAN[tautan];
  if (!jenisBoleh.includes(d.jenis)) throw salahIsi("jenis", `${JENIS_DOKUMEN[d.jenis]} tidak diunggah di sini.`);
  if (d.tanggal > tanggalHariIniWita()) throw salahIsi("tanggal", "Tidak boleh setelah hari ini.");
  if (tautan === "" && asal.tahun < 2000) throw salahIsi("tanggal", "Periksa tahunnya.");
  if (aktor.disiplin.ubah) return;
  // Tanpa izin disiplin, dokumennya akan hilang dari pandangan pengunggahnya sendiri.
  if (tautan === "" && asal.kelompok === "ETIK") throw salahIsi("kelompok", "Dokumen etik dan disiplin hanya diunggah pemegang izin disiplin.");
  if (d.terbatas) throw salahIsi("terbatas", "Tanda terbatas hanya bisa dipasang pemegang izin disiplin.");
}

const nilaiTerbatas = (asal: Asal, pilihan: boolean) => asal.terbatas === "SELALU" || (asal.terbatas === "PILIHAN" && pilihan);

/**
 * Perintah pertama tiap transaksi: yang punya asal mengunci rapat atau program kerjanya, supaya
 * unggahan dan perubahan jadwal tidak saling menyalip; yang berdiri sendiri mengunci barisnya
 * sendiri, atau antre bila barisnya belum ada (supaya berkas yang sama tidak masuk dua kali).
 */
async function kunciAsal(tx: Tx, d: { tautan: string; tautanId: string; tahun: number; id?: string }): Promise<void> {
  if (d.tautan === "RAPAT") await kunciRapat(tx, d.tautanId);
  else if (d.tautan !== "") await kunciProker(tx, d.tahun);
  else if (d.id) await kunciDokumen(tx, d.id);
  else await antrekanPenambahan(tx);
}

/** Unggah satu dokumen. Laporan evaluasi yang sudah ada diganti; yang lama tetap tersimpan. */
export async function unggahDokumen(
  d: NilaiDokumenBaru,
  berkas: { nama: string; isi: Uint8Array },
  aktor: AktorKegiatan,
): Promise<{ id: string; berubah: boolean }> {
  const tautanId = d.tautan === "" ? "" : d.tautanId;
  const asalAwal = await periksaAsal(getAppDb(), d, aktor);
  periksaIsian(d, d.tautan, asalAwal, aktor);
  const { mime, halaman } = await periksaLampiran(berkas.isi);
  const hash = sha256(berkas.isi);
  const id = idBaru();
  const lokasi = `${AKAR}/${asalAwal.tahun}/${id}.${EKSTENSI[mime]}`;
  let terpakai = false;
  // Berkas dulu, baris kemudian: baris tanpa berkas tidak pernah terlihat.
  try {
    await simpanBerkas(lokasi, berkas.isi);
    const hasil = await jalankanKegiatan(aktor, async (tx, catat) => {
      await kunciAsal(tx, { tautan: d.tautan, tautanId, tahun: asalAwal.tahun });
      const asal = await periksaAsal(tx, d, aktor);
      periksaIsian(d, d.tautan, asal, aktor);
      const setempat = await tx.komkepDokumen.findMany({
        where: { tautan: d.tautan, tautanId, ...(d.tautan === "" && { sha256: hash }), ...DOKUMEN_TERLIHAT(aktor.disiplin) },
      });
      const lama = d.jenis === "EVALUASI" ? setempat.find((x) => x.jenis === "EVALUASI") : undefined;
      const kembar = setempat.find((x) => x.sha256 === hash);
      if (lama && kembar === lama) return { id: lama.id, berubah: false };
      if (kembar) throw salahIsi("berkas", `Berkas yang sama sudah ada: ${JENIS_DOKUMEN[kembar.jenis as JenisDokumen]}, "${kembar.judul}".`);
      if (d.tautan !== "" && !lama && setempat.length >= BATAS_PROKER.dokumenPerTautan) {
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
          tautan: d.tautan,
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
  // Surat keputusan disiplin dikelola dari halaman orangnya (tahap berikutnya).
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
    const asal = await periksaAsal(tx, { tautan: lama.tautan, tautanId: lama.tautanId, tanggal: d.tanggal, kelompok: d.kelompok }, aktor);
    periksaIsian(d, lama.tautan, asal, aktor);
    const baru = { ...d, kelompok: asal.kelompok, terbatas: nilaiTerbatas(asal, d.terbatas) };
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
        kelompok: baru.kelompok,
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
  const d = await getAppDb().komkepDokumen.findFirst({ where: { id, ...DOKUMEN_TERLIHAT(aktor.disiplin) } });
  if (!d) throw new NotFoundError(TIDAK_ADA);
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
    const asal = await periksaAsal(
      tx,
      { tautan, tautanId: lama.tautanId, tanggal: keIso(lama.tanggal)!, kelompok: lama.kelompok as KelompokProker | null },
      aktor,
    );
    const terbatas = nilaiTerbatas(asal, lama.terbatas);
    if (tautan !== "") {
      const setempat = await tx.komkepDokumen.findMany({ where: { tautan, tautanId: lama.tautanId, dihapusAt: null }, select: { jenis: true } });
      if (lama.jenis === "EVALUASI" && setempat.some((x) => x.jenis === "EVALUASI")) {
        throw new BusinessRuleError("Bulan itu sudah punya laporan evaluasi. Hapus yang sekarang dulu bila yang lama mau dipakai.");
      }
      if (setempat.length >= BATAS_PROKER.dokumenPerTautan) throw new BusinessRuleError(`Di asalnya sudah ada ${BATAS_PROKER.dokumenPerTautan} berkas.`);
    }
    await tx.komkepDokumen.update({ where: { id }, data: { dihapusAt: null, tahun: asal.tahun, kelompok: asal.kelompok, terbatas, ...naik } });
    await catat({ tahun: asal.tahun, id, aksi: "DOKUMEN_PULIHKAN", terbatas, rincian: { jenis: lama.jenis, judul: lama.judul } });
  });
}

/* ------------------------------------------------------------------ daftar */

/** `asal` = tempat dokumen ini diunggah; null = berdiri sendiri. */
export type DokumenTampil = BerkasTampil & {
  kelompok: KelompokProker | null;
  tautan: TautanDokumen;
  asal: { label: string; href: string } | null;
  /** Tanda terbatasnya tidak bisa dilepas (kegiatan rahasia, rapat terbatas). */
  selaluTerbatas: boolean;
  /** Boleh mengubah dan menghapusnya (selain izin modulnya). */
  bolehKelola: boolean;
};

async function lengkapi(dokumen: readonly KomkepDokumen[], disiplin: AksesDisiplin): Promise<DokumenTampil[]> {
  const id = (tautan: TautanDokumen) => [...new Set(dokumen.flatMap((d) => (d.tautan === tautan ? [d.tautanId] : [])))];
  const [barisJadwal, barisRapat] = await Promise.all([
    getAppDb().komkepProkerJadwal.findMany({ where: { id: { in: id("JADWAL") } }, include: { kegiatan: true } }),
    // Dokumen rapat terbatas ikut terbatas, jadi judul rapat yang terbaca di sini memang boleh dilihat.
    getAppDb().komkepRapat.findMany({ where: { id: { in: id("RAPAT") }, ...(!disiplin.lihat && { terbatas: false }) }, select: { id: true, judul: true, terbatas: true } }),
  ]);
  const jadwal = new Map(barisJadwal.map((j) => [j.id, j]));
  const rapat = new Map(barisRapat.map((r) => [r.id, r]));
  const halaman = "/komite-keperawatan/program-kerja";
  return dokumen.map((d) => {
    const j = d.tautan === "JADWAL" ? jadwal.get(d.tautanId) : undefined;
    const r = d.tautan === "RAPAT" ? rapat.get(d.tautanId) : undefined;
    let asal: DokumenTampil["asal"] = null;
    if (d.tautan === "PROKER") asal = { label: `Program kerja ${d.tahun}`, href: `${halaman}?tahun=${d.tahun}` };
    else if (d.tautan === "EVALUASI") {
      asal = { label: `Evaluasi ${NAMA_BULAN[Number(d.tautanId.slice(5)) - 1]} ${d.tahun}`, href: `${halaman}?tahun=${d.tahun}&tab=evaluasi` };
    } else if (r) asal = { label: r.judul, href: `/komite-keperawatan/rapat/${r.id}` };
    else if (j) asal = { label: `${j.kegiatan.nama}, ${NAMA_BULAN[j.bulan - 1]}`, href: `${halaman}?tahun=${d.tahun}&jadwal=${j.id}` };
    return {
      ...keBerkas(d),
      kelompok: d.kelompok as KelompokProker | null,
      tautan: d.tautan as TautanDokumen,
      asal,
      selaluTerbatas: j ? kegiatanRahasia(j.kegiatan) : (r?.terbatas ?? false),
      bolehKelola: bolehKelola(d, disiplin),
    };
  });
}

/** Asal yang sudah dikenal aplikasi ini. */
const TAUTAN_DIKENAL = { tautan: { in: Object.keys(JENIS_PER_TAUTAN) } };

/** Semua dokumen satu tahun, terbaru dulu. */
export async function daftarDokumen(tahun: number, disiplin: AksesDisiplin): Promise<DokumenTampil[]> {
  const dokumen = await getAppDb().komkepDokumen.findMany({
    where: { tahun, ...TAUTAN_DIKENAL, ...DOKUMEN_TERLIHAT(disiplin) },
    orderBy: [{ tanggal: "desc" }, { createdAt: "desc" }],
  });
  return lengkapi(dokumen, disiplin);
}

/** Tahun yang punya dokumen, ditambah tahun berjalan. Terbaru dulu. */
export async function tahunDokumen(disiplin: AksesDisiplin): Promise<{ tahun: number; jumlah: number }[]> {
  const kini = Number(tanggalHariIniWita().slice(0, 4));
  const ada = await getAppDb().komkepDokumen.groupBy({ by: ["tahun"], where: { ...TAUTAN_DIKENAL, ...DOKUMEN_TERLIHAT(disiplin) }, _count: true });
  const peta = new Map(ada.map((t) => [t.tahun, t._count]));
  if (!peta.has(kini) && kini >= TAHUN_PROKER_AWAL) peta.set(kini, 0);
  return [...peta].map(([tahun, jumlah]) => ({ tahun, jumlah })).sort((a, b) => b.tahun - a.tahun);
}

export type DokumenTerhapus = DokumenTampil & { tahun: number; dihapusAt: string; penghapus: string; alasan: string };

/** Dokumen yang dihapus atau diganti, terbaru dulu, beserta siapa dan mengapa. */
export async function dokumenTerhapus(disiplin: AksesDisiplin): Promise<DokumenTerhapus[]> {
  const db = getAppDb();
  const dokumen = await db.komkepDokumen.findMany({
    where: { dihapusAt: { not: null }, ...TAUTAN_DIKENAL, ...(!disiplin.lihat && { terbatas: false }) },
    orderBy: { dihapusAt: "desc" },
    take: 500,
  });
  const log = await db.komkepKegiatanLog.findMany({
    where: { objek: "DOKUMEN", objekId: { in: dokumen.map((d) => d.id) }, aksi: "DOKUMEN_HAPUS" },
    orderBy: { id: "asc" },
  });
  const hapus = new Map(log.map((l) => [l.objekId, l]));
  const tampil = await lengkapi(dokumen, disiplin);
  return dokumen.map((d, i) => {
    const dihapusAt = d.dihapusAt!;
    const l = hapus.get(d.id);
    // Tanpa catatan penghapusan (atau catatannya dari penghapusan yang lebih lama) = digantikan berkas baru.
    const catatan = l && l.createdAt >= dihapusAt ? l : null;
    const { alasan } = (catatan?.rincian ?? {}) as { alasan?: string };
    return {
      ...tampil[i],
      tahun: d.tahun,
      dihapusAt: dihapusAt.toISOString(),
      penghapus: catatan?.aktorNama ?? "",
      alasan: alasan ?? "Diganti berkas yang lebih baru",
    };
  });
}

export const hitungDokumenTerhapus = (disiplin: AksesDisiplin) =>
  getAppDb().komkepDokumen.count({ where: { dihapusAt: { not: null }, ...TAUTAN_DIKENAL, ...(!disiplin.lihat && { terbatas: false }) } });
