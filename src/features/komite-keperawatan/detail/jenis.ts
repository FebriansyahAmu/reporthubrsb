import type { JenisIzin } from "@/server/modules/komite-keperawatan/komkep.constants";
import type { IsianIzin, IsianTenaga } from "@/server/modules/komite-keperawatan/komkep.isian";
import type { BerkasIzin, DetailTenaga, IzinTenaga, ProsesTenaga } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";

/** Dialog yang sedang terbuka di halaman detail. */
export type Terbuka =
  | { dialog: "tenaga"; fokus?: keyof IsianTenaga; saran?: Partial<IsianTenaga> }
  | { dialog: "hapus-tenaga" }
  | { dialog: "izin"; jenis: JenisIzin; izin?: IzinTenaga; fokus?: keyof IsianIzin }
  | { dialog: "hapus-izin"; izin: IzinTenaga }
  | { dialog: "lihat-berkas" | "hapus-berkas"; nomor: string; berkas: BerkasIzin }
  | { dialog: "proses"; tahap?: string }
  | { dialog: "batal-proses"; proses: ProsesTenaga };

/** Yang boleh dilakukan pembaca halaman ini; server memeriksanya lagi. */
export type Boleh = { ubah: boolean; hapus: boolean };
export type PropsBagian = { d: DetailTenaga; boleh: Boleh; buka: (t: Terbuka) => void };

export const urlApi = (id: string) => `/api/komite-keperawatan/tenaga/${id}`;
