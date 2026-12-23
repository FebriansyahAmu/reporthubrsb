import "server-only";
import { tanggalHariIniWita } from "@/lib/format";
import { isSimgosConfigured } from "@/server/lib/env";
import { ValidationError } from "@/server/lib/errors";
import { judulPeriode, rentangBulan, tambahHari } from "@/server/modules/rl32/rl32.periode";
import { instansiRl35 } from "@/server/modules/rl35/rl35.kategori";
import { JUMLAH_TAHUN_RL12, TAHUN_AWAL_INDIKATOR, type JenisLaporan } from "./indikator.constants";
import { queryAlokasiTt, queryBedMaster, queryKunjunganPerBulan, queryLegRanap } from "./indikator.dal";
import { bulanDalam, hitungTotal, jumlahHari, susunIndikator, type MasukanSusun, type Rentang } from "./indikator.hitung";
import { ruangIndikator } from "./indikator.ruang";
import { bacaTetapanTt } from "./indikator.tempat-tidur";
import type { IndikatorQuery } from "./indikator.schema";
import type { IndikatorResult, TitikPeriode } from "./indikator.types";

const awalTahun = (t: number) => `${t}-01-01`;
const akhirTahun = (t: number) => `${t}-12-31`;

/**
 * RL 1.2 / RL 3.1. Kunjungan rawat inap dibaca sekali dari SIMGOS (READ-ONLY) untuk
 * seluruh rentang yang dibutuhkan, lalu dihitung di memori untuk periode terpilih, tren
 * bulanan, dan (RL 1.2) tiga tahun terakhir. Periode berjalan dihitung s.d. hari ini:
 * hari yang belum terjadi tidak ikut menjadi pembagi.
 */
export async function getIndikator(jenis: JenisLaporan, q: IndikatorQuery): Promise<IndikatorResult> {
  const hariIni = tanggalHariIniWita();
  const { from, to } = q.bulan ? rentangBulan(q.tahun, q.bulan) : { from: awalTahun(q.tahun), to: akhirTahun(q.tahun) };
  if (from > hariIni) throw new ValidationError({ formErrors: ["Periode belum dimulai"], fieldErrors: {} });

  const potong = (a: string, b: string): Rentang => ({ from: a, sampai: b < hariIni ? b : hariIni });
  const rentang = potong(from, to);
  const satuan = q.bulan ? ("bulan" as const) : ("tahun" as const);
  const tahunAwal = jenis === "rl12" && satuan === "tahun" ? Math.max(TAHUN_AWAL_INDIKATOR, q.tahun - JUMLAH_TAHUN_RL12 + 1) : q.tahun;
  const data = potong(awalTahun(tahunAwal), akhirTahun(q.tahun));
  const besok = tambahHari(data.sampai, 1);

  const adaSimgos = isSimgosConfigured();
  const [{ siap, tetapan }, legs, ruang, sensus, master, kunjungan, instansi] = await Promise.all([
    bacaTetapanTt(),
    adaSimgos ? queryLegRanap(data.from, besok) : [],
    adaSimgos ? ruangIndikator() : [],
    adaSimgos ? queryAlokasiTt(data.from, data.sampai) : new Map(),
    adaSimgos ? queryBedMaster() : new Map(),
    adaSimgos && jenis === "rl12" ? queryKunjunganPerBulan(data.from, besok) : null,
    adaSimgos ? instansiRl35().catch(() => null) : null,
  ]);

  const masukan = (r: Rentang): MasukanSusun => ({
    legs,
    ruang,
    tt: { tetapan, sensus, master: new Map([...master].map(([id, b]) => [id, b.reguler])) },
    rentang: r,
    metode: q.hp,
  });
  const kunjunganPerHari = (r: Rentang) =>
    kunjungan ? bulanDalam(r.from, r.sampai).reduce((n, b) => n + (kunjungan.get(b) ?? 0), 0) / jumlahHari(r) : null;
  const titik = (kunci: string, r: Rentang): TitikPeriode => ({ kunci, ...hitungTotal(masukan(r)), kunjunganPerHari: kunjunganPerHari(r) });

  const hasil = susunIndikator(masukan(rentang));
  const total = { ...hasil.total, kunjunganPerHari: kunjunganPerHari(rentang) };
  const tahunRl12 = Array.from({ length: q.tahun - tahunAwal + 1 }, (_, i) => q.tahun - i);

  return {
    jenis,
    metode: q.hp,
    periode: { from, to, sampai: rentang.sampai, hari: jumlahHari(rentang), berjalan: to >= hariIni },
    satuan,
    judulPeriode: judulPeriode(from, to),
    instansi,
    ...hasil,
    total,
    formulirRl12:
      jenis !== "rl12"
        ? []
        : satuan === "tahun"
          ? tahunRl12.map((t) => titik(String(t), potong(awalTahun(t), akhirTahun(t))))
          : [titik(from.slice(0, 7), rentang)],
    tren: bulanDalam(awalTahun(q.tahun), potong(from, akhirTahun(q.tahun)).sampai).map((b) => {
      const r = rentangBulan(Number(b.slice(0, 4)), Number(b.slice(5, 7)));
      return titik(b, potong(r.from, r.to));
    }),
    ttSiap: siap,
    updatedAt: new Date().toISOString(),
  };
}
