import "server-only";
import { z } from "zod";
import { getAppDb } from "@/server/db/app.client";
import { BusinessRuleError, ConflictError } from "@/server/lib/errors";
import { bedaIsian } from "./komkep.isian";
import type { AktorKomkep } from "./komkep.jaga";
import { BATAS_PENANDATANGAN, KOLOM_PENANDATANGAN, PENANDATANGAN_KOSONG, type IsianPenandatangan } from "./komkep.penandatangan";
import { teks } from "./komkep.schema";
import { jalankan, naik, pastikanVersi } from "./komkep.transaksi";

/** Pengaturan modul di `komkep_pengaturan`, satu baris per kunci. */

const KUNCI = "PENANDATANGAN";

/** Tabel belum dibuat (migrasi belum dijalankan): Prisma P2021. Layar yang sudah ada tetap jalan tanpanya. */
export const tabelBelumAda = (e: unknown) => (e as { code?: string } | null)?.code === "P2021";

const nip = (judul: string) =>
  z
    .string()
    .transform((s) => s.replace(/[\s.]/g, ""))
    .pipe(z.string().regex(/^\d*$/, `${judul} hanya berisi angka.`).max(BATAS_PENANDATANGAN.nip, `${judul} paling banyak ${BATAS_PENANDATANGAN.nip} angka.`));
const { ketuaNama, ketuaNip, etikNama, etikNip, direkturNama, direkturNip } = KOLOM_PENANDATANGAN;
const kolom = z.object({
  ketuaNama: teks(BATAS_PENANDATANGAN.nama, ketuaNama),
  ketuaNip: nip(ketuaNip),
  etikNama: teks(BATAS_PENANDATANGAN.nama, etikNama),
  etikNip: nip(etikNip),
  direkturNama: teks(BATAS_PENANDATANGAN.nama, direkturNama),
  direkturNip: nip(direkturNip),
});
/** `versi` 0 = belum pernah disimpan. */
export const skemaPenandatangan = kolom.extend({ versi: z.number().int().min(0) });

/** Yang disimpan sebelum sebuah kolom ditambahkan dilengkapi kosong; isi yang rusak dibaca kosong, supaya laporannya tetap terbuka. */
const uraiNilai = (nilai: unknown): IsianPenandatangan => kolom.safeParse({ ...PENANDATANGAN_KOSONG, ...(nilai as object | null) }).data ?? PENANDATANGAN_KOSONG;

export type Penandatangan = { isian: IsianPenandatangan; versi: number; /** false = tabelnya belum dibuat, jadi belum bisa disimpan. */ siap: boolean };

export async function bacaPenandatangan(): Promise<Penandatangan> {
  try {
    const b = await getAppDb().komkepPengaturan.findUnique({ where: { kunci: KUNCI } });
    return { isian: b ? uraiNilai(b.nilai) : PENANDATANGAN_KOSONG, versi: b?.versi ?? 0, siap: true };
  } catch (e) {
    if (tabelBelumAda(e)) return { isian: PENANDATANGAN_KOSONG, versi: 0, siap: false };
    throw e;
  }
}

export async function simpanPenandatangan(d: z.output<typeof skemaPenandatangan>, aktor: AktorKomkep): Promise<{ berubah: boolean }> {
  const { versi, ...baru } = d;
  try {
    return await jalankan(aktor, async (tx, catat) => {
      const lama = await tx.komkepPengaturan.findUnique({ where: { kunci: KUNCI } });
      const isianLama = lama ? uraiNilai(lama.nilai) : PENANDATANGAN_KOSONG;
      pastikanVersi({ versi: lama?.versi ?? 0 }, versi, isianLama);
      const beda = bedaIsian(isianLama, baru);
      if (!beda) return { berubah: false };
      if (!lama) await tx.komkepPengaturan.create({ data: { kunci: KUNCI, nilai: baru } });
      else {
        // Versinya diperiksa sekali lagi saat menulis: dua orang bisa menyimpan bersamaan.
        const { count } = await tx.komkepPengaturan.updateMany({ where: { kunci: KUNCI, versi }, data: { nilai: baru, ...naik } });
        if (count === 0) throw new ConflictError("Penandatangan baru saja diubah orang lain. Muat ulang halaman, lalu periksa lagi.");
      }
      await catat({ tenagaId: null, aksi: "PENANDATANGAN_UBAH", rincian: { ubah: beda } });
      return { berubah: true };
    });
  } catch (e) {
    if (tabelBelumAda(e)) throw new BusinessRuleError("Penandatangan belum bisa disimpan: tabel komkep_pengaturan belum dibuat. Minta pengelola aplikasi menjalankan migrasinya.");
    throw e;
  }
}
