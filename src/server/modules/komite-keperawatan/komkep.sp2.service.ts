import "server-only";
import type { KomkepDisiplin, KomkepSuratPeringatan } from "@/generated/app/client";
import { getAppDb } from "@/server/db/app.client";
import { writeAudit } from "@/server/lib/audit";
import { BusinessRuleError, NotFoundError } from "@/server/lib/errors";
import { tambahBulan } from "./komkep.aturan";
import { keDate, keIso } from "./komkep.dal";
import type { AktorKomkep } from "./komkep.jaga";
import { bacaPenandatangan, tabelBelumAda } from "./komkep.pengaturan";
import { KOLOM_PENANDATANGAN } from "./komkep.penandatangan";
import { teksJam } from "./komkep.rapat.aturan";
import { duaAngka, nomorSp2, type NilaiSp2 } from "./komkep.sp2";
import { pdfSp2 } from "./komkep.sp2.pdf";
import { tanggalBerhari, tanggalPanjang } from "./komkep.teks";
import { salahIsi, type Tx } from "./komkep.transaksi";

/**
 * Surat SP-2 milik satu tindakan disiplin: isinya disimpan, PDF-nya disusun saat dibuka. Seperti
 * `komkep.disiplin.service`, izinnya diperiksa pemanggil, dan perubahannya dicatat oleh layanan itu.
 */

export const nilaiSp2 = (s: KomkepSuratPeringatan): NilaiSp2 => ({
  urut: s.urut,
  pelanggaran: s.pelanggaran,
  nomorSp1: s.nomorSp1,
  hadapTanggal: keIso(s.hadapTanggal)!,
  hadapJam: s.hadapJam,
  hadapTempat: s.hadapTempat,
});

/** Bekal formulirnya. */
export type PersiapanSp2 = {
  /** false = tabelnya belum dibuat, jadi suratnya belum bisa disusun. */
  siap: boolean;
  /** Nomor urut terakhir per tahun. */
  urutTerakhir: Record<number, number>;
  /** Nama dan NIP penandatangan yang belum diisi di Pengaturan; tercetak sebagai titik-titik. */
  belumDiisi: string[];
};

/** Surat milik beberapa tindakan sekaligus, beserta bekal formulirnya. */
export async function bacaSp2(disiplinId: readonly string[]): Promise<{ surat: KomkepSuratPeringatan[]; persiapan: PersiapanSp2 }> {
  const db = getAppDb();
  const { isian } = await bacaPenandatangan();
  const belumDiisi = (["etikNama", "etikNip", "ketuaNama", "ketuaNip"] as const).filter((k) => !isian[k]).map((k) => KOLOM_PENANDATANGAN[k]);
  try {
    const [surat, terakhir] = await Promise.all([
      db.komkepSuratPeringatan.findMany({ where: { disiplinId: { in: [...disiplinId] } } }),
      db.komkepSuratPeringatan.groupBy({ by: ["tahun"], where: { dihapusAt: null }, _max: { urut: true } }),
    ]);
    return { surat, persiapan: { siap: true, urutTerakhir: Object.fromEntries(terakhir.map((t) => [t.tahun, t._max.urut ?? 0])), belumDiisi } };
  } catch (e) {
    if (tabelBelumAda(e)) return { surat: [], persiapan: { siap: false, urutTerakhir: {}, belumDiisi } };
    throw e;
  }
}

/** Nama dan NIP penandatangan surat menurut Pengaturan sekarang. */
export async function penandatanganSp2() {
  const { etikNama, etikNip, ketuaNama, ketuaNip } = (await bacaPenandatangan()).isian;
  return { etikNama, etikNip, ketuaNama, ketuaNip };
}
export type PenandatanganSp2 = Awaited<ReturnType<typeof penandatanganSp2>>;

type Tindakan = Pick<KomkepDisiplin, "id" | "tanggal">;

export async function sp2Milik(tx: Tx, disiplinId: string): Promise<KomkepSuratPeringatan | null> {
  try {
    return await tx.komkepSuratPeringatan.findUnique({ where: { disiplinId } });
  } catch (e) {
    if (tabelBelumAda(e)) return null;
    throw e;
  }
}

/** `tahunFormulir`: tahun yang nomornya ditawarkan formulir. Formulir bisa dibuka 31 Desember dan disimpan 1 Januari. */
async function periksaNomor(tx: Tx, { id, tanggal }: Tindakan, urut: number, tahunFormulir?: number): Promise<void> {
  const tahun = tanggal.getUTCFullYear();
  const aktif = { tahun, dihapusAt: null, disiplinId: { not: id } };
  const gantiTahun = tahunFormulir !== undefined && tahunFormulir !== tahun;
  if (!gantiTahun && (await tx.komkepSuratPeringatan.count({ where: { ...aktif, urut } })) === 0) return;
  const { _max } = await tx.komkepSuratPeringatan.aggregate({ where: aktif, _max: { urut: true } });
  const sebab = gantiTahun ? `Suratnya kini bertahun ${tahun}, nomornya dihitung ulang` : `Nomor ${duaAngka(urut)} sudah dipakai surat lain tahun ${tahun}`;
  throw salahIsi("urut", `${sebab}. Berikutnya ${duaAngka((_max.urut ?? 0) + 1)}.`);
}

/** Buat atau ganti isi surat satu tindakan; null = suratnya dihapus. Panggil di dalam kunci orangnya. */
export async function simpanSp2(tx: Tx, t: Tindakan, isi: NilaiSp2 | null, ttd: PenandatanganSp2, tahunFormulir?: number): Promise<void> {
  if (!isi) {
    await tx.komkepSuratPeringatan.deleteMany({ where: { disiplinId: t.id } });
    return;
  }
  const tanggal = keIso(t.tanggal)!;
  if (isi.hadapTanggal < tanggal) throw salahIsi("hadapTanggal", `Tidak boleh sebelum tanggal suratnya, ${tanggalPanjang(tanggal)}.`);
  if (isi.hadapTanggal > tambahBulan(tanggal, 12)) throw salahIsi("hadapTanggal", "Lebih dari setahun setelah suratnya. Periksa tahunnya.");
  await periksaNomor(tx, t, isi.urut, tahunFormulir);
  const data = { ...isi, ...ttd, hadapTanggal: keDate(isi.hadapTanggal), tahun: t.tanggal.getUTCFullYear() };
  await tx.komkepSuratPeringatan.upsert({ where: { disiplinId: t.id }, create: { disiplinId: t.id, ...data }, update: data });
}

/** Surat ikut terhapus dan pulih bersama tindakannya. Nomornya bisa saja sudah dipakai surat lain selama terhapus. */
export async function tandaiSp2(tx: Tx, t: Tindakan, dihapusAt: Date | null): Promise<void> {
  const surat = await sp2Milik(tx, t.id);
  if (!surat) return;
  if (!dihapusAt && (await tx.komkepSuratPeringatan.count({ where: { tahun: surat.tahun, urut: surat.urut, dihapusAt: null } })) > 0) {
    throw new BusinessRuleError(`Nomor suratnya, ${nomorSp2(surat.urut, keIso(t.tanggal)!)}, sudah dipakai surat lain. Ubah dulu nomor surat itu, lalu pulihkan lagi.`);
  }
  await tx.komkepSuratPeringatan.update({ where: { disiplinId: t.id }, data: { dihapusAt } });
}

/** PDF suratnya. Setiap kali dibuka dicatat: siapa dan kapan. */
export async function cetakSp2(disiplinId: string, unduh: boolean, aktor: AktorKomkep): Promise<{ isi: Uint8Array; nama: string }> {
  const surat = await getAppDb().komkepSuratPeringatan.findFirst({
    where: { disiplinId, dihapusAt: null, disiplin: { dihapusAt: null, tenaga: { dihapusAt: null } } },
    include: { disiplin: { select: { tanggal: true, tenaga: { select: { nama: true } } } } },
  });
  if (!surat) throw new NotFoundError("Surat ini tidak ada atau sudah dihapus. Muat ulang halaman.");
  const kini = await penandatanganSp2();
  const tanggal = keIso(surat.disiplin.tanggal)!;
  // Yang masih kosong saat suratnya disimpan mengikuti Pengaturan sekarang.
  const penanda = (peran: "etik" | "ketua") => {
    const [nama, nip] = [`${peran}Nama`, `${peran}Nip`] as const;
    const orangSama = !surat[nama] || surat[nama] === kini[nama];
    return { nama: surat[nama] || kini[nama], nip: surat[nip] || (orangSama ? kini[nip] : "") };
  };
  const isi = await pdfSp2({
    nomor: nomorSp2(surat.urut, tanggal),
    tanggal: tanggalPanjang(tanggal),
    nama: surat.disiplin.tenaga.nama,
    pelanggaran: surat.pelanggaran,
    nomorSp1: surat.nomorSp1,
    hadap: { hari: tanggalBerhari(keIso(surat.hadapTanggal)!), jam: teksJam(surat.hadapJam), tempat: surat.hadapTempat },
    etik: penanda("etik"),
    ketua: penanda("ketua"),
  });
  // Gagal mencatat = suratnya tidak diserahkan.
  const action = unduh ? "komkep.disiplin_sp2_unduh" : "komkep.disiplin_sp2_buka";
  await writeAudit({ actorId: aktor.id, actorName: aktor.nama, action, targetId: disiplinId, ip: aktor.ip }, { strict: true });
  // Tanpa nama orangnya: nama berkas tersisa di folder unduhan komputer bersama.
  return { isi, nama: `Surat Peringatan 2 nomor ${duaAngka(surat.urut)} tahun ${surat.tahun}.pdf` };
}
