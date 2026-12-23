import "server-only";
import { tanggalHariIniWita } from "@/lib/format";
import { isSimgosConfigured } from "@/server/lib/env";
import { judulPeriode, satuanPeriode, tambahHari } from "@/server/modules/rl32/rl32.periode";
import { instansiRl35 } from "@/server/modules/rl35/rl35.kategori";
import { queryInap, queryJalan, queryPenjamin } from "./rl319.dal";
import { susunRl319 } from "./rl319.hitung";
import { bacaPetaTersimpan } from "./rl319.pemetaan";
import type { Rl319Query } from "./rl319.schema";
import type { Rl319Result } from "./rl319.types";

/**
 * RL 3.19 (SIRS 6) Cara Bayar pada periode. Pengganti SP `LaporanRL319Revisi` yang selalu nol:
 * pasien per cara bayar dari SIMGOS (READ-ONLY), dikelompokkan ke baris formulir dengan
 * pemetaan bawaan + pemetaan petugas di DB aplikasi.
 */
export async function getRl319({ from, to }: Rl319Query): Promise<Rl319Result> {
  const hariIni = tanggalHariIniWita();
  // Periode berjalan: bulan yang belum terjadi tidak ditampilkan sebagai nol.
  const sampai = to < hariIni ? to : from > hariIni ? from : hariIni;
  const base = {
    periode: { from, to, berjalan: to >= hariIni },
    judulPeriode: judulPeriode(from, to),
    satuan: satuanPeriode(from, to),
    updatedAt: new Date().toISOString(),
  };
  if (!isSimgosConfigured()) {
    return { ...base, instansi: null, petaSiap: false, ...susunRl319({ from, to: sampai, master: [], peta: new Map(), jalan: [], inap: [] }) };
  }

  const besok = tambahHari(sampai, 1);
  const [instansi, { siap, peta }, master, jalan, inap] = await Promise.all([
    instansiRl35().catch(() => null),
    bacaPetaTersimpan(),
    queryPenjamin(),
    queryJalan(from, besok),
    queryInap(from, besok),
  ]);
  return { ...base, instansi, petaSiap: siap, ...susunRl319({ from, to: sampai, master, peta, jalan, inap }) };
}
