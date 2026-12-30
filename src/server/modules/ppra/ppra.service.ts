import "server-only";
import { tanggalHariIniWita } from "@/lib/format";
import { isSimgosConfigured } from "@/server/lib/env";
import { BusinessRuleError } from "@/server/lib/errors";
import { judulPeriode, tambahHari } from "@/server/modules/rl32/rl32.periode";
import { queryIcdKode } from "@/server/modules/verifikasi-klaim/koding.dal";
import { JK_IGD, MAKS_EKSPOR_PPRA } from "./ppra.constants";
import { queryItemResep, queryKode, queryKunjunganInap, queryLanjutInap, queryNamaDokter, queryNamaPasien } from "./ppra.dal";
import { aturanPakai, dosisTertulis, layananDari, pilah, rawatInapPer, saring, susunKode } from "./ppra.hitung";
import { bacaObatDinilai } from "./ppra.pemetaan";
import { UKURAN_HALAMAN_PPRA, type PpraEkspor, type PpraQuery } from "./ppra.schema";
import type { BarisKode, BarisPpra, ItemResep, ObatDinilai, PpraResult } from "./ppra.types";

/**
 * Laporan PPRA: satu baris per antibiotik yang diresepkan dokter, dari SIMGOS (READ-ONLY).
 * Item seluruh periode dibaca ringan dulu untuk ringkasan dan saringan; nama, diagnosa,
 * tindakan, dan rawat inap hanya dibaca untuk baris yang ditampilkan.
 */

type Dasar = Omit<PpraResult, "halaman" | "baris"> & { items: ItemResep[]; obat: ReadonlyMap<number, ObatDinilai> };

async function siapkan({ from, to, layanan, obat: zat, cari }: PpraEkspor): Promise<Dasar> {
  const base = {
    periode: { from, to, berjalan: to >= tanggalHariIniWita() },
    judulPeriode: judulPeriode(from, to),
    updatedAt: new Date().toISOString(),
  };
  const adaSimgos = isSimgosConfigured();
  const dinilai = adaSimgos ? await bacaObatDinilai() : { siap: false, obat: [] };
  const obat = new Map(dinilai.obat.filter((o) => o.status !== "tidak").map((o) => [o.id, o]));
  const mentah = adaSimgos ? await queryItemResep(from, tambahHari(to, 1), [...obat.keys()], cari) : [];
  const { masuk, luar } = pilah(mentah, obat);
  const { baris, ringkas } = saring(masuk, obat, { layanan, obat: zat });
  return { ...base, petaSiap: dinilai.siap, ringkas, luar, items: baris, obat };
}

const unik = <T>(xs: Iterable<T>) => [...new Set(xs)];

function kelompokkan(baris: readonly BarisKode[]): Map<string, BarisKode[]> {
  const out = new Map<string, BarisKode[]>();
  for (const b of baris) {
    const k = `${b.jenis}|${b.nopen}`;
    out.set(k, [...(out.get(k) ?? []), b]);
  }
  return out;
}

async function lengkapi(items: readonly ItemResep[], obat: ReadonlyMap<number, ObatDinilai>): Promise<BarisPpra[]> {
  if (items.length === 0) return [];
  const nopen = unik(items.map((i) => i.nopen));
  const [pasien, dokter, inapSendiri] = await Promise.all([
    queryNamaPasien(unik(items.map((i) => i.norm))),
    queryNamaDokter(unik(items.map((i) => i.dpjp).filter((id) => id > 0))),
    queryKunjunganInap(nopen),
  ]);

  // Pasien IGD yang kemudian dirawat inap di pendaftaran lain mengikuti rawat inapnya.
  const inap = rawatInapPer(inapSendiri);
  const lanjut = await queryLanjutInap(unik(items.filter((i) => i.jk === JK_IGD && !inap.has(i.nopen)).map((i) => i.nopen)));
  const nopenLanjut = unik(lanjut.values());
  const [inapLanjut, kode] = await Promise.all([queryKunjunganInap(nopenLanjut), queryKode(unik([...nopen, ...nopenLanjut]))]);
  for (const [n, r] of rawatInapPer(inapLanjut)) inap.set(n, r);

  const kodeJenis = (jenis: BarisKode["jenis"]) => unik(kode.filter((b) => b.jenis === jenis && b.kode).map((b) => b.kode));
  const [icd10, icd9] = await Promise.all([queryIcdKode("10", kodeJenis("diagnosa")), queryIcdKode("9", kodeJenis("tindakan"))]);
  const nama = { diagnosa: new Map(icd10.map((x) => [x.kode, x.nama])), tindakan: new Map(icd9.map((x) => [x.kode, x.nama])) };
  const per = kelompokkan(kode);

  return items.map((i) => {
    const nopenInap = inap.has(i.nopen) ? i.nopen : lanjut.get(i.nopen);
    const rawat = nopenInap ? inap.get(nopenInap) : undefined;
    // Pendaftaran tempat resep ditulis dulu; bila belum dikode, pakai pendaftaran rawat inap lanjutannya.
    const teks = (jenis: BarisKode["jenis"]) => {
      for (const n of [i.nopen, nopenInap]) {
        const t = n ? susunKode(per.get(`${jenis}|${n}`) ?? [], nama[jenis]) : [];
        if (t.length > 0) return t;
      }
      return [];
    };
    return {
      id: i.id,
      tanggal: i.tanggal,
      obat: obat.get(i.barang)!.nama,
      dosis: dosisTertulis(i),
      aturanPakai: aturanPakai(i),
      pasien: pasien.get(i.norm) ?? "",
      norm: String(i.norm).padStart(8, "0"),
      dpjp: dokter.get(i.dpjp) ?? "",
      layanan: layananDari(i.jk),
      ruangan: i.ruangan,
      tindakan: teks("tindakan"),
      diagnosa: teks("diagnosa"),
      masuk: rawat?.masuk ?? null,
      keluar: rawat?.keluar ?? null,
      los: rawat?.los ?? null,
    };
  });
}

/** Satu halaman laporan. Halaman di luar jangkauan dikembalikan ke yang terakhir. */
export async function getPpra(input: PpraQuery): Promise<PpraResult> {
  const { items, obat, ...dasar } = await siapkan(input);
  const jumlah = Math.max(1, Math.ceil(items.length / UKURAN_HALAMAN_PPRA));
  const ke = Math.min(input.halaman, jumlah);
  const baris = await lengkapi(items.slice((ke - 1) * UKURAN_HALAMAN_PPRA, ke * UKURAN_HALAMAN_PPRA), obat);
  return { ...dasar, halaman: { ke, ukuran: UKURAN_HALAMAN_PPRA, jumlah }, baris };
}

/** Semua baris sesuai saringan, untuk Excel. Ditolak bila terlalu banyak, tidak pernah dipotong diam-diam. */
export async function getPpraSemua(input: PpraEkspor): Promise<PpraResult> {
  const { items, obat, ...dasar } = await siapkan(input);
  if (items.length > MAKS_EKSPOR_PPRA) {
    throw new BusinessRuleError(`Terlalu banyak baris (${items.length.toLocaleString("id-ID")}) untuk satu berkas. Persempit periodenya.`);
  }
  return { ...dasar, halaman: { ke: 1, ukuran: items.length, jumlah: 1 }, baris: await lengkapi(items, obat) };
}
