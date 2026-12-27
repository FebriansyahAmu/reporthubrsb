import type { JadwalTampil, KegiatanTampil, ProkerTampil } from "@/server/modules/komite-keperawatan/komkep.proker.service";

/** Sudah punya catatan, berkas, atau rapat: bulannya tidak bisa dilepas (server memeriksanya lagi). */
export const berisi = (j: JadwalTampil): boolean =>
  j.keadaan === "SELESAI" || j.keadaan === "NIHIL" || j.keadaan === "TIDAK" || j.hasil !== "" || j.hambatan !== "" || j.berkas.length > 0 || j.rapat !== null;

export type JadwalTerpilih = { kegiatan: KegiatanTampil; jadwal: JadwalTampil };
export function cariJadwal(data: ProkerTampil, id: string): JadwalTerpilih | null {
  for (const kegiatan of data.kegiatan) {
    const jadwal = kegiatan.jadwal.find((j) => j.id === id);
    if (jadwal) return { kegiatan, jadwal };
  }
  return null;
}

/** Bulan yang paling masuk akal dibuka dulu: bulan berjalan, atau ujung tahun yang terdekat. */
export function bulanAwal(data: Pick<ProkerTampil, "tahun" | "hariIni">): number {
  const [tahun, bulan] = data.hariIni.split("-").map(Number);
  return tahun === data.tahun ? bulan : tahun > data.tahun ? 12 : 1;
}

/** 1–12 bila tahun ini sedang berjalan; 0 untuk tahun lain. */
export const bulanBerjalan = (data: Pick<ProkerTampil, "tahun" | "hariIni">): number =>
  data.hariIni.startsWith(String(data.tahun)) ? Number(data.hariIni.slice(5, 7)) : 0;
