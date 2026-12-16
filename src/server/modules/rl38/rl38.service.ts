import "server-only";
import { tanggalHariIniWita } from "@/lib/format";
import { isSimgosConfigured } from "@/server/lib/env";
import { judulPeriode, satuanPeriode } from "@/server/modules/rl32/rl32.periode";
import { instansiRl35 } from "@/server/modules/rl35/rl35.kategori";
import { queryCacahTindakan, queryHasilPerTes, queryHasilUnik, queryLokasiHasil, queryTindakanLab } from "./rl38.dal";
import { parameterHasil, susunRl38, susunUnit } from "./rl38.hitung";
import { bacaPetaTersimpan } from "./rl38.pemetaan";
import type { Rl38Query } from "./rl38.schema";
import type { Rl38Result } from "./rl38.types";

/** Nilai berbeda yang dicarikan lokasinya, lokasi yang dibaca, dan yang ditampilkan per nilai. */
const MAKS_NILAI_PERIKSA = 40;
const MAKS_LOKASI = 200;
const MAKS_LOKASI_PER_NILAI = 5;

/**
 * RL 3.8 (SIRS 6) Laboratorium pada periode. Jumlah = tindakan di ruang
 * laboratorium; rata-rata = angka hasil ÷ banyaknya hasil (juknis) — keduanya
 * dari SIMGOS (READ-ONLY), dikelompokkan dengan pemetaan di DB aplikasi.
 */
export async function getRl38({ from, to }: Rl38Query): Promise<Rl38Result> {
  const base = {
    periode: { from, to, berjalan: to >= tanggalHariIniWita() },
    judulPeriode: judulPeriode(from, to),
    satuan: satuanPeriode(from, to),
    updatedAt: new Date().toISOString(),
  };
  if (!isSimgosConfigured()) {
    return { ...base, instansi: null, ...susunRl38({ tindakan: [], peta: new Map(), cacah: [], hasil: [], perTes: [] }) };
  }

  const dari = `${from} 00:00:00`;
  const sampai = `${to} 23:59:59`;
  const [instansi, tindakan, peta, cacah] = await Promise.all([
    instansiRl35().catch(() => null),
    queryTindakanLab(),
    bacaPetaTersimpan(),
    queryCacahTindakan(dari, sampai),
  ]);
  const unit = susunUnit(tindakan, peta);
  const parameterPerTes = parameterHasil(unit, true);
  const tindakanPerTes = [...new Set(unit.filter((u) => parameterPerTes.includes(u.parameterId)).map((u) => u.tindakan.id))];
  const [hasil, perTes] = await Promise.all([
    queryHasilUnik(dari, sampai, parameterHasil(unit, false)),
    queryHasilPerTes(dari, sampai, tindakanPerTes, parameterPerTes),
  ]);
  const r = susunRl38({ tindakan, peta, cacah, hasil, perTes });

  const lokasi = await queryLokasiHasil(
    dari,
    sampai,
    // Kunjungan ber-HIV tidak pernah dicarikan lokasinya (kerahasiaan status pasien).
    r.periksa.filter((p) => p.alasan !== "kesimpulan").slice(0, MAKS_NILAI_PERIKSA).map((p) => ({ parameter: p.parameterId, hasil: p.hasil })),
    MAKS_LOKASI,
  );
  const periksa = r.periksa.map((p) => ({
    ...p,
    lokasi: lokasi
      .filter((l) => l.parameter === p.parameterId && l.hasil === p.hasil)
      .slice(0, MAKS_LOKASI_PER_NILAI)
      .map(({ kunjungan, waktu }) => ({ kunjungan, waktu })),
  }));
  return { ...base, instansi, ...r, periksa };
}
