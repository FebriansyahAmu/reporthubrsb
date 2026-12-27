import "server-only";
import { getAppDb } from "@/server/db/app.client";
import { writeAudit } from "@/server/lib/audit";
import { BusinessRuleError, NotFoundError } from "@/server/lib/errors";
import { bacaBerkas, hapusBerkas, sha256, simpanBerkas } from "@/server/lib/storage";
import { EKSTENSI, periksaLampiran, sanitasiNama } from "@/server/modules/verifikasi-klaim/paket.berkas";
import type { AktorKomkep } from "./komkep.jaga";
import { kunciTenaga } from "./komkep.kunci";
import { idBaru, jalankan, type Tx } from "./komkep.transaksi";

/**
 * Berkas (scan) SIP. Isinya di STORAGE_DIR, keterangannya di `komkep_berkas`. Satu SIP
 * paling banyak satu berkas aktif; yang diganti atau dihapus tetap tersimpan, tetapi
 * tidak bisa lagi dibuka dari aplikasi.
 */

const AKAR = "komite-keperawatan/sip";
const AKTIF = { where: { dihapusAt: null } };

async function cariSip(db: Pick<Tx, "komkepIzin">, tenagaId: string, izinId: string) {
  const sip = await db.komkepIzin.findFirst({
    where: { id: izinId, tenagaId, jenis: "SIP", dihapusAt: null, tenaga: { dihapusAt: null } },
    include: { berkas: AKTIF },
  });
  if (!sip) throw new NotFoundError("SIP ini tidak ada atau sudah dihapus. Muat ulang halaman.");
  return sip;
}

/** Unggah atau ganti berkas satu SIP. Berkas yang sama persis dengan yang tersimpan tidak ditulis ulang. */
export async function unggahBerkasSip(
  tenagaId: string,
  izinId: string,
  berkas: { nama: string; isi: Uint8Array },
  aktor: AktorKomkep,
): Promise<{ id: string; berubah: boolean }> {
  await cariSip(getAppDb(), tenagaId, izinId);
  const { mime, halaman } = await periksaLampiran(berkas.isi);
  const hash = sha256(berkas.isi);
  const id = idBaru();
  const lokasi = `${AKAR}/${tenagaId}/${id}.${EKSTENSI[mime]}`;
  let terpakai = false;
  // Berkas dulu, baris kemudian: baris tanpa berkas tidak pernah terlihat.
  try {
    await simpanBerkas(lokasi, berkas.isi);
    const hasil = await jalankan(aktor, async (tx, catat) => {
      await kunciTenaga(tx, tenagaId);
      const sip = await cariSip(tx, tenagaId, izinId);
      const lama = sip.berkas[0];
      if (lama?.sha256 === hash) return { id: lama.id, berubah: false };
      if (lama) await tx.komkepBerkas.update({ where: { id: lama.id }, data: { dihapusAt: new Date() } });
      const nama = sanitasiNama(berkas.nama, mime);
      await tx.komkepBerkas.create({
        data: {
          id,
          izinId,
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
      await catat({ tenagaId, aksi: lama ? "BERKAS_GANTI" : "BERKAS_UNGGAH", rincian: { isi: { nomor: sip.nomor, berkas: nama } } });
      return { id, berubah: true };
    });
    terpakai = hasil.berubah;
    return hasil;
  } finally {
    if (!terpakai) await buangBilaBatal(lokasi, () => getAppDb().komkepBerkas.count({ where: { id } }));
  }
}

/**
 * Berkas dari unggahan yang gagal. Dibuang hanya bila barisnya pasti tidak ada: sambungan bisa
 * putus saat menunggu jawaban COMMIT, padahal barisnya sudah tersimpan.
 */
export async function buangBilaBatal(lokasi: string, hitungBaris: () => Promise<number>): Promise<void> {
  try {
    if ((await hitungBaris()) === 0) await hapusBerkas(lokasi);
  } catch (e) {
    // Lebih baik ada berkas tanpa baris daripada baris tanpa berkas.
    console.error(`[komkep.berkas] berkas unggahan yang gagal belum dibersihkan: ${lokasi}`, e);
  }
}

async function berkasAktif(db: Pick<Tx, "komkepBerkas">, id: string) {
  const b = await db.komkepBerkas.findFirst({
    where: { id, dihapusAt: null, izin: { dihapusAt: null, tenaga: { dihapusAt: null } } },
    include: { izin: { select: { tenagaId: true, nomor: true } } },
  });
  if (!b) throw new NotFoundError("Berkas ini sudah diganti atau dihapus. Muat ulang halaman.");
  return b;
}

/** Isi berkas, dicocokkan dengan sha256 saat diunggah. Pengunduhan dicatat. */
export async function bacaBerkasSip(id: string, unduh: boolean, aktor: AktorKomkep): Promise<{ isi: Uint8Array; mime: string; nama: string }> {
  const b = await berkasAktif(getAppDb(), id);
  const isi = await bacaBerkas(b.lokasi);
  if (!isi) throw new NotFoundError("Berkas tidak ditemukan di penyimpanan. Hubungi admin sistem.");
  if (sha256(isi) !== b.sha256) {
    console.error(`[komkep.berkas] isi berkas ${b.id} tidak cocok dengan sha256 tersimpan`);
    throw new BusinessRuleError("Isi berkas berbeda dari saat diunggah. Hubungi admin sistem.");
  }
  if (unduh) {
    await writeAudit({ actorId: aktor.id, actorName: aktor.nama, action: "komkep.berkas_unduh", targetId: b.izin.tenagaId, ip: aktor.ip });
  }
  return { isi, mime: b.mime, nama: b.nama };
}

export async function hapusBerkasSip(id: string, alasan: string, aktor: AktorKomkep): Promise<void> {
  const { tenagaId } = (await berkasAktif(getAppDb(), id)).izin;
  await jalankan(aktor, async (tx, catat) => {
    await kunciTenaga(tx, tenagaId);
    const b = await berkasAktif(tx, id);
    await tx.komkepBerkas.update({ where: { id }, data: { dihapusAt: new Date() } });
    await catat({ tenagaId, aksi: "BERKAS_HAPUS", rincian: { isi: { nomor: b.izin.nomor, berkas: b.nama }, alasan } });
  });
}
