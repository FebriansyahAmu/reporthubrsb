import "server-only";
import { getAppDb } from "@/server/db/app.client";
import { writeAudit } from "@/server/lib/audit";
import { isSimgosConfigured, tulisTriaseSimrsAktif } from "@/server/lib/env";
import type { Aktor, IsianForm, SinkronSimrs } from "./isian.types";
import {
  formTriaseLengkap,
  gabungArsip,
  rencanaPulihkan,
  rencanaTulisTriase,
  type ArsipNilai,
  type UbahTriase,
} from "./triase.simrs";
import { kunciTriaseEpisode, kunciTriaseId, transaksiTriase, tulisTriase } from "./triase.simrs.dal";

/**
 * Tulis-balik RM.04 Triase → SIMGOS `medicalrecord.triage` (izin user 18 Des 2026).
 *
 * Dipanggil SETELAH isian tersimpan di reporthub (simpan & tautkan). Gagal di
 * sini TIDAK menggagalkan simpan isian — status dikembalikan ke layar dan
 * dicoba lagi pada simpan berikutnya (rencana selalu dihitung ulang dari nilai
 * SIMGOS terkini, jadi tak ada antrean yang bisa basi).
 *
 * Urutan aman: kunci baris (FOR UPDATE) → hitung rencana → UPDATE → ARSIP di
 * reporthub → commit SIMGOS. Arsip gagal = transaksi SIMGOS dibatalkan, jadi
 * tak pernah ada perubahan SIMGOS tanpa jejak nilai lamanya.
 */

/** Simpan beruntun petugas yang sama dalam jendela ini digabung ke satu baris arsip. */
const JENDELA_GABUNG_MS = 10 * 60_000;

const STATUS = { TERKIRIM: "TERKIRIM", DIPULIHKAN: "DIPULIHKAN" } as const;

/** Kode galat ringkas untuk log/audit — tanpa isi klinis / identitas pasien. */
function kodeGalat(e: unknown): string {
  const o = e as { code?: unknown; errno?: unknown; name?: unknown } | null;
  const kode = [o?.code, o?.errno].filter((x) => typeof x === "string" || typeof x === "number").join("/");
  return (kode || (typeof o?.name === "string" ? o.name : "Error")).slice(0, 60);
}

async function arsipkan(isian: Pick<IsianForm, "id" | "nopen">, triageId: number, ubah: readonly UbahTriase[], aktor: Aktor) {
  const db = getAppDb();
  const terakhir = await db.formRmTriaseSimrs.findFirst({
    where: {
      isianId: isian.id,
      triageId,
      status: STATUS.TERKIRIM,
      aktorId: aktor.id,
      updatedAt: { gte: new Date(Date.now() - JENDELA_GABUNG_MS) },
    },
    orderBy: { updatedAt: "desc" },
  });
  const g = gabungArsip(
    terakhir ? { lama: terakhir.nilaiLama as ArsipNilai, baru: terakhir.nilaiBaru as ArsipNilai } : null,
    ubah,
  );
  if (terakhir) {
    await db.formRmTriaseSimrs.update({
      where: { id: terakhir.id },
      data: { nilaiLama: g.lama as object, nilaiBaru: g.baru as object, jumlahKirim: { increment: 1 } },
    });
  } else {
    await db.formRmTriaseSimrs.create({
      data: {
        isianId: isian.id,
        nopen: isian.nopen,
        triageId,
        status: STATUS.TERKIRIM,
        nilaiLama: g.lama as object,
        nilaiBaru: g.baru as object,
        aktorId: aktor.id,
        aktorNama: aktor.nama,
      },
    });
  }
}

/** Isian yang ikut ditulis ke triase SIMRS: RM.04, tertaut, masih DRAF. */
export const ikutTulisTriase = (isian: Pick<IsianForm, "kode" | "tertaut" | "status">) =>
  isian.kode === "RM.04" && isian.tertaut && isian.status === "DRAF";

/**
 * Samakan triase SIMRS episode tertaut dengan isian RM.04. Null bila isian
 * tak berlaku (bukan RM.04 / belum tertaut / bukan DRAF).
 */
export async function tulisTriaseSimrs(isian: IsianForm, aktor: Aktor): Promise<SinkronSimrs | null> {
  if (!ikutTulisTriase(isian)) return null;
  const waktu = new Date().toISOString();
  if (!tulisTriaseSimrsAktif() || !isSimgosConfigured()) return { status: "nonaktif", jumlah: 0, waktu };
  const form = formTriaseLengkap(isian.data);
  try {
    return await transaksiTriase(async (tx): Promise<SinkronSimrs> => {
      const baris = await kunciTriaseEpisode(tx, isian.nopen);
      if (!baris) return { status: "tidak-ada", jumlah: 0, waktu };
      const ubah = rencanaTulisTriase(form, baris.json);
      if (ubah.length === 0) return { status: "sama", jumlah: 0, waktu };
      const n = await tulisTriase(tx, baris.id, isian.nopen, ubah);
      if (n !== 1) throw Object.assign(new Error("UPDATE triage tidak mengenai tepat satu baris"), { code: `BARIS_${n}` });
      await arsipkan(isian, baris.id, ubah, aktor);
      return { status: "terkirim", jumlah: ubah.length, waktu };
    });
  } catch (e) {
    const galat = kodeGalat(e);
    console.error(`[form-rm] tulis triase SIMRS gagal (isian ${isian.id}): ${galat}`);
    await writeAudit({
      actorId: aktor.id,
      actorName: aktor.nama,
      action: "form-rm.triase-simrs.gagal",
      targetId: isian.id,
      metadata: { nopen: isian.nopen, galat },
      ip: aktor.ip,
    });
    return { status: "gagal", jumlah: 0, waktu };
  }
}

/**
 * Pulihkan triase SIMRS yang pernah ditulis dari isian ini (dipakai saat
 * tautan dilepas: isian ternyata milik pasien lain). Arsip terbaru dulu, per
 * kunci hanya bila nilai SIMRS masih = nilai yang kita tulis. Tak melempar:
 * hasil dicatat di arsip (DIPULIHKAN + pesan) dan audit.
 */
export async function pulihkanTriaseSimrs(
  isianId: string,
  nopen: string,
  aktor: Aktor,
): Promise<{ dipulihkan: number; dilewati: number; gagal: number }> {
  const hasil = { dipulihkan: 0, dilewati: 0, gagal: 0 };
  if (!nopen || !isSimgosConfigured()) return hasil;
  const db = getAppDb();
  const arsip = await db.formRmTriaseSimrs.findMany({
    where: { isianId, nopen, status: STATUS.TERKIRIM },
    orderBy: { createdAt: "desc" },
  });
  for (const a of arsip) {
    try {
      const r = await transaksiTriase(async (tx) => {
        const baris = await kunciTriaseId(tx, a.triageId, nopen);
        if (!baris) return { ubah: 0, dilewati: Object.keys(a.nilaiBaru as object).length };
        const rencana = rencanaPulihkan(baris.json, { lama: a.nilaiLama as ArsipNilai, baru: a.nilaiBaru as ArsipNilai });
        if (rencana.ubah.length) {
          const n = await tulisTriase(tx, baris.id, nopen, rencana.ubah);
          if (n !== 1) throw Object.assign(new Error("Pemulihan triage tidak mengenai tepat satu baris"), { code: `BARIS_${n}` });
        }
        return { ubah: rencana.ubah.length, dilewati: rencana.dilewati.length };
      });
      await db.formRmTriaseSimrs.update({
        where: { id: a.id },
        data: {
          status: STATUS.DIPULIHKAN,
          pesan: `Dipulihkan ${r.ubah} kunci${r.dilewati ? `, ${r.dilewati} dilewati (sudah diubah sesudahnya)` : ""} oleh ${aktor.nama}`.slice(0, 300),
        },
      });
      hasil.dipulihkan += r.ubah;
      hasil.dilewati += r.dilewati;
    } catch (e) {
      hasil.gagal += 1;
      console.error(`[form-rm] pulihkan triase SIMRS gagal (arsip ${a.id}): ${kodeGalat(e)}`);
    }
  }
  if (arsip.length) {
    await writeAudit({
      actorId: aktor.id,
      actorName: aktor.nama,
      action: "form-rm.triase-simrs.pulihkan",
      targetId: isianId,
      metadata: { nopen, arsip: arsip.length, ...hasil },
      ip: aktor.ip,
    });
  }
  return hasil;
}
