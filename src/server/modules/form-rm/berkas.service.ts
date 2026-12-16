import "server-only";
import { randomBytes } from "node:crypto";
import { Prisma, type FormRmLampiran } from "@/generated/app/client";
import { BATAS_BERKAS, type BerkasPenunjang, type MetaBerkas } from "@/features/form-rm/berkas/berkas";
import { getAppDb } from "@/server/db/app.client";
import { writeAudit } from "@/server/lib/audit";
import { BusinessRuleError, ForbiddenError, NotFoundError, ValidationError } from "@/server/lib/errors";
import { bacaBerkas, hapusBerkas, sha256, simpanBerkas } from "@/server/lib/storage";
import { deteksiMimeFoto } from "@/server/modules/inventaris/barang.foto";
import { EKSTENSI, periksaLampiran, sanitasiNama } from "@/server/modules/verifikasi-klaim/paket.berkas";
import type { MimeLampiran } from "@/server/modules/verifikasi-klaim/verifikasi.constants";
import type { AktorBerkas } from "./berkas.jaga";
import { getFormRmHeader } from "./form-rm.service";

/**
 * BERKAS PENUNJANG per episode. Isi di STORAGE_DIR, metadata di
 * `form_rm_lampiran`. Tidak pernah dihapus permanen: rekam medis, jadi baris &
 * berkasnya tetap ada setelah ditandai terhapus (tak lagi bisa dibuka dari aplikasi).
 */

const AKAR = "form-rm/berkas";
const hariDb = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`);

const audit = (aktor: AktorBerkas, aksi: string, b: Pick<FormRmLampiran, "id" | "nopen" | "jenis" | "sha256" | "ukuran">) =>
  writeAudit({
    actorId: aktor.id,
    actorName: aktor.nama,
    action: `form-rm.berkas.${aksi}`,
    targetId: b.id,
    metadata: { nopen: b.nopen, jenis: b.jenis, ukuran: b.ukuran, sha256: b.sha256 },
    ip: aktor.ip,
  });

/** Pengunggah boleh menarik berkasnya sendiri; milik orang lain hanya pengelola rekam medis. */
const bolehHapus = (b: Pick<FormRmLampiran, "diunggahOlehId">, aktor: AktorBerkas): boolean =>
  aktor.kelola || (aktor.unggah && b.diunggahOlehId === aktor.id);

const keDto = (b: FormRmLampiran, aktor: AktorBerkas): BerkasPenunjang => ({
  id: b.id,
  nopen: b.nopen,
  judul: b.judul,
  jenis: b.jenis,
  tanggal: b.tanggalPemeriksaan.toISOString().slice(0, 10),
  keterangan: b.keterangan,
  nama: b.namaBerkas,
  gambar: b.mime.startsWith("image/"),
  miniatur: b.lokasiMiniatur !== null,
  halaman: b.halaman,
  ukuran: b.ukuran,
  olehNama: b.diunggahOlehNama,
  diunggahAt: b.createdAt.toISOString(),
  bolehHapus: bolehHapus(b, aktor),
});

/** Berkas aktif beberapa episode (episode ini + IGD asal / rawat inap lanjutannya). */
export async function daftarBerkasPenunjang(nopens: readonly string[], aktor: AktorBerkas): Promise<BerkasPenunjang[]> {
  if (!aktor.lihat || nopens.length === 0) return [];
  const rows = await getAppDb().formRmLampiran.findMany({ where: { nopen: { in: [...nopens] }, dihapusAt: null } });
  return rows.map((r) => keDto(r, aktor));
}

export async function unggahBerkasPenunjang(
  nopen: string,
  berkas: { nama: string; isi: Uint8Array; miniatur: Uint8Array | null },
  meta: MetaBerkas,
  aktor: AktorBerkas,
): Promise<BerkasPenunjang> {
  if (!aktor.unggah) throw new ForbiddenError();
  const { mime, halaman } = await periksaLampiran(berkas.isi);
  const mimeMiniatur = berkas.miniatur && mime !== "application/pdf" ? deteksiMimeFoto(berkas.miniatur) : null;
  if (berkas.miniatur && berkas.miniatur.byteLength > BATAS_BERKAS.miniatur) {
    throw new ValidationError({ formErrors: [], fieldErrors: { miniatur: ["Miniatur terlalu besar"] } });
  }

  const pasien = await getFormRmHeader(nopen);
  if (!pasien) throw new NotFoundError("Pendaftaran pasien tidak ditemukan");
  const db = getAppDb();
  const hash = sha256(berkas.isi);
  const [jumlah, kembar] = await Promise.all([
    db.formRmLampiran.count({ where: { nopen, dihapusAt: null } }),
    db.formRmLampiran.findFirst({ where: { nopen, aktifKunci: hash }, select: { id: true } }),
  ]);
  if (kembar) throw new BusinessRuleError("Berkas yang sama sudah ada di pasien ini");
  if (jumlah >= BATAS_BERKAS.perEpisode) {
    throw new BusinessRuleError(`Satu pendaftaran paling banyak ${BATAS_BERKAS.perEpisode} berkas`);
  }

  const id = randomBytes(12).toString("hex");
  const lokasi = `${AKAR}/${nopen}/${id}.${EKSTENSI[mime]}`;
  const lokasiMiniatur = mimeMiniatur ? `${AKAR}/${nopen}/${id}.mini` : null;
  // Berkas dulu, baris kemudian: baris tanpa berkas tak pernah terlihat petugas.
  try {
    await simpanBerkas(lokasi, berkas.isi);
    if (lokasiMiniatur && berkas.miniatur) await simpanBerkas(lokasiMiniatur, berkas.miniatur);
    const row = await db.formRmLampiran.create({
      data: {
        id,
        nopen,
        norm: pasien.norm,
        judul: meta.judul,
        jenis: meta.jenis,
        tanggalPemeriksaan: hariDb(meta.tanggal),
        keterangan: meta.keterangan,
        namaBerkas: sanitasiNama(berkas.nama, mime),
        mime,
        ukuran: berkas.isi.byteLength,
        halaman,
        sha256: hash,
        aktifKunci: hash,
        lokasi,
        lokasiMiniatur,
        diunggahOlehId: aktor.id,
        diunggahOlehNama: aktor.nama,
      },
    });
    await audit(aktor, "unggah", row);
    return keDto(row, aktor);
  } catch (e) {
    await Promise.all([hapusBerkas(lokasi), lokasiMiniatur && hapusBerkas(lokasiMiniatur)]).catch(() => {});
    // Dua unggahan berkas yang sama bersamaan: indeks unik menahan yang kedua.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new BusinessRuleError("Berkas yang sama sudah ada di pasien ini");
    }
    throw e;
  }
}

async function berkasAktif(id: string): Promise<FormRmLampiran> {
  const row = await getAppDb().formRmLampiran.findUnique({ where: { id } });
  if (!row || row.dihapusAt) throw new NotFoundError("Berkas tidak ditemukan");
  return row;
}

/** Isi berkas asli (dicocokkan dengan sha256 saat diunggah) atau miniaturnya. */
export async function bacaBerkasPenunjang(
  id: string,
  mode: "lihat" | "miniatur" | "unduh",
  aktor: AktorBerkas,
): Promise<{ isi: Uint8Array; mime: string; nama: string }> {
  if (!aktor.lihat) throw new ForbiddenError();
  const row = await berkasAktif(id);
  if (mode === "miniatur") {
    const mini = row.lokasiMiniatur ? await bacaBerkas(row.lokasiMiniatur) : null;
    const mime = mini && deteksiMimeFoto(mini);
    if (!mini || !mime) throw new NotFoundError("Miniatur tidak ditemukan");
    return { isi: mini, mime, nama: "miniatur" };
  }
  const isi = await bacaBerkas(row.lokasi);
  if (!isi) throw new NotFoundError("Berkas tidak ditemukan di penyimpanan");
  if (sha256(isi) !== row.sha256) {
    console.error(`[form-rm.berkas] isi berkas ${row.id} tidak cocok dengan sha256 tersimpan`);
    throw new BusinessRuleError("Isi berkas berbeda dari saat diunggah. Hubungi admin sistem.");
  }
  if (mode === "unduh") await audit(aktor, "unduh", row);
  return { isi, mime: row.mime as MimeLampiran, nama: row.namaBerkas };
}

export async function hapusBerkasPenunjang(id: string, alasan: string, aktor: AktorBerkas): Promise<{ id: string }> {
  const row = await berkasAktif(id);
  if (!bolehHapus(row, aktor)) throw new ForbiddenError("Hanya pengunggah atau pengelola rekam medis yang bisa menghapus berkas ini");
  const { count } = await getAppDb().formRmLampiran.updateMany({
    where: { id, dihapusAt: null },
    data: { dihapusAt: new Date(), dihapusOlehId: aktor.id, dihapusOlehNama: aktor.nama, alasanHapus: alasan, aktifKunci: null },
  });
  if (count === 0) throw new NotFoundError("Berkas tidak ditemukan");
  await audit(aktor, "hapus", row);
  return { id };
}
