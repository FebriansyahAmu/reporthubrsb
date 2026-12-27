import "server-only";
import { Prisma } from "@/generated/app/client";
import { getAppDb } from "@/server/db/app.client";
import { writeAudit } from "@/server/lib/audit";
import { BusinessRuleError, ConflictError } from "@/server/lib/errors";
import { bacaKonteksImpor, keDate } from "./komkep.dal";
import { bacaImpor } from "./komkep.excel";
import { periksaBaris, type HasilBaris, type TenagaImpor } from "./komkep.impor";
import type { AktorKomkep } from "./komkep.jaga";
import { antrekanPenambahan } from "./komkep.kunci";
import { simpanPosisiAkhirTahun } from "./komkep.posisi";
import { idBaru } from "./komkep.transaksi";

export type RingkasImpor = { baris: number; baru: number; ada: number; galat: number; perluDicek: number };
export type PratinjauImpor = { ringkas: RingkasImpor; baris: Omit<HasilBaris, "data">[] };

const hitung = (h: readonly HasilBaris[]): RingkasImpor => ({
  baris: h.length,
  baru: h.filter((x) => x.status === "baru").length,
  ada: h.filter((x) => x.status === "ada").length,
  galat: h.filter((x) => x.status === "galat").length,
  perluDicek: h.filter((x) => x.status === "baru" && x.catatan.length > 0).length,
});

async function baca(buf: Buffer) {
  const isi = await bacaImpor(buf);
  if ("galat" in isi) throw new BusinessRuleError(isi.galat);
  return isi.baris;
}

/** Periksa berkas tanpa menulis apa pun. */
export async function pratinjauImpor(buf: Buffer): Promise<PratinjauImpor> {
  const hasil = periksaBaris(await baca(buf), await bacaKonteksImpor());
  return {
    ringkas: hitung(hasil),
    baris: hasil.map(({ baris, status, nama, unit, sip, catatan }) => ({ baris, status, nama, unit, sip, catatan })),
  };
}

/**
 * Simpan baris yang lolos dalam SATU transaksi. Berkas diperiksa ulang di dalam
 * transaksi karena data bisa berubah sejak pratinjau.
 */
export async function simpanImpor(buf: Buffer, aktor: AktorKomkep): Promise<RingkasImpor> {
  const baris = await baca(buf);
  let ringkas: RingkasImpor;
  await simpanPosisiAkhirTahun();
  try {
    ringkas = await getAppDb().$transaction(
      async (tx) => {
        await antrekanPenambahan(tx);
        const hasil = periksaBaris(baris, await bacaKonteksImpor(tx));
        const baru = hasil.flatMap((h) => (h.status === "baru" && h.data ? [{ id: idBaru(), baris: h.baris, d: h.data }] : []));
        if (baru.length > 0) await tulis(tx, baru, aktor);
        return hitung(hasil);
      },
      { maxWait: 10_000, timeout: 60_000 },
    );
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new ConflictError("Data yang sama baru saja disimpan pengguna lain. Periksa berkas sekali lagi.");
    }
    throw e;
  }
  // Tanpa nama/NIP/nama berkas: audit_log dibaca lebih banyak orang.
  await writeAudit({ actorId: aktor.id, actorName: aktor.nama, action: "komkep.impor", metadata: ringkas, ip: aktor.ip });
  return ringkas;
}

async function tulis(tx: Prisma.TransactionClient, baru: { id: string; baris: number; d: TenagaImpor }[], aktor: AktorKomkep) {
  await tx.komkepTenaga.createMany({
    data: baru.map(({ id, d }) => ({
      id,
      gelarDepan: d.gelarDepan,
      nama: d.nama,
      gelarBelakang: d.gelarBelakang,
      nip: d.nip,
      kepegawaian: d.kepegawaian,
      golongan: d.golongan,
      profesi: d.profesi,
      pendidikan: d.pendidikan,
      jabatan: d.jabatan,
      jenisKelamin: d.jenisKelamin,
      tanggalLahir: d.tanggalLahir ? keDate(d.tanggalLahir) : null,
      unitId: d.unitId,
      unitRangkapId: d.unitRangkapId,
      statusKerja: d.statusKerja,
      catatan: d.catatan,
    })),
  });
  await tx.komkepIzin.createMany({
    data: baru.flatMap(({ id, d }) => [
      ...(d.str ? [{ id: idBaru(), tenagaId: id, jenis: "STR", nomor: d.str }] : []),
      ...(d.sip
        ? [
            {
              id: idBaru(),
              tenagaId: id,
              jenis: "SIP",
              nomor: d.sip.nomor,
              penerbit: d.sip.penerbit,
              tanggalTerbit: d.sip.terbit ? keDate(d.sip.terbit) : null,
              berlakuSampai: keDate(d.sip.sampai),
            },
          ]
        : []),
    ]),
  });
  await tx.komkepProses.createMany({
    data: baru.flatMap(({ id, d }) => (d.proses ? [{ id: idBaru(), tenagaId: id, ...d.proses }] : [])),
  });
  await tx.komkepLog.createMany({
    data: baru.map(({ id, baris }) => ({
      tenagaId: id,
      aksi: "IMPOR",
      rincian: { sumber: "Impor Excel", baris },
      aktorId: aktor.id,
      aktorNama: aktor.nama,
    })),
  });
}
