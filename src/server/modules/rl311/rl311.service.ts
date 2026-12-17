import "server-only";
import { tanggalHariIniWita } from "@/lib/format";
import { isSimgosConfigured } from "@/server/lib/env";
import { judulPeriode, satuanPeriode } from "@/server/modules/rl32/rl32.periode";
import { instansiRl35 } from "@/server/modules/rl35/rl35.kategori";
import {
  queryDiagnosaGigi,
  queryKunjunganGigi,
  queryRuangGigi,
  queryTindakanGigi,
  queryTindakanLuar,
  queryTindakanMaster,
} from "./rl311.dal";
import { petaEfektif, susunRl311 } from "./rl311.hitung";
import { bacaPetaTersimpan, namaIcd } from "./rl311.pemetaan";
import type { Rl311Query } from "./rl311.schema";
import type { Rl311Result } from "./rl311.types";

/**
 * RL 3.11 (SIRS 6) Gigi dan Mulut pada periode. Pengganti SP `LaporanRL311Revisi`
 * yang selalu nol (tabel pemetaannya di SIMGOS terbalik dan tak menyaring ruangan):
 * tindakan & diagnosa poliklinik gigi dari SIMGOS (READ-ONLY), dikelompokkan dengan
 * pemetaan bawaan + pemetaan petugas di DB aplikasi.
 */
export async function getRl311({ from, to }: Rl311Query): Promise<Rl311Result> {
  const base = {
    periode: { from, to, berjalan: to >= tanggalHariIniWita() },
    judulPeriode: judulPeriode(from, to),
    satuan: satuanPeriode(from, to),
    updatedAt: new Date().toISOString(),
  };
  const kosong = () =>
    susunRl311({ from, to, master: [], namaIcd: new Map(), peta: new Map(), tindakan: [], diagnosa: [], luar: new Map(), kunjungan: 0 });
  if (!isSimgosConfigured()) return { ...base, instansi: null, ruang: [], petaSiap: false, ...kosong() };

  const dari = `${from} 00:00:00`;
  const sampai = `${to} 23:59:59`;
  const [instansi, ruangGigi, { siap, peta }] = await Promise.all([instansiRl35().catch(() => null), queryRuangGigi(), bacaPetaTersimpan()]);
  const ruang = ruangGigi.map((r) => r.id);
  const [tindakan, diagnosa, kunjungan] = await Promise.all([
    queryTindakanGigi(dari, sampai, ruang),
    queryDiagnosaGigi(dari, sampai, ruang),
    queryKunjunganGigi(dari, sampai, ruang),
  ]);
  const idTersimpan = [...peta.keys()].filter((k) => k.startsWith("tindakan:")).map((k) => Number(k.slice(9)));
  const master = await queryTindakanMaster([...new Set([...tindakan.map((t) => t.tindakan), ...idTersimpan])]);
  // Tindakan yang masuk baris RL: dicari juga di ruang lain sebagai keterangan.
  const tindakanGigi = master.filter((t) => petaEfektif("tindakan", String(t.id), t.nama, t.jenis, peta).rlId != null).map((t) => t.id);
  const [luar, nama] = await Promise.all([queryTindakanLuar(dari, sampai, ruang, tindakanGigi), namaIcd(diagnosa.map((d) => d.kode))]);

  return {
    ...base,
    instansi,
    ruang: ruangGigi,
    petaSiap: siap,
    ...susunRl311({ from, to, master, namaIcd: nama, peta, tindakan, diagnosa, luar, kunjungan }),
  };
}
