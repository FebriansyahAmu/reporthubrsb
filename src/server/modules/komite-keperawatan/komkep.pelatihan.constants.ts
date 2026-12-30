/** Kode & label kebutuhan pelatihan. Bebas `server-only` (dipakai layar juga). */

export const UNTUK = { PERAWAT: "Perawat", BIDAN: "Bidan", KEDUANYA: "Keduanya" } as const;
export type Untuk = keyof typeof UNTUK;

/** Melekat pada pelatihannya, bukan pada orangnya. Kosong di DB = belum dinilai komite. */
export const PRIORITAS = { TINGGI: "Tinggi", SEDANG: "Sedang", RENDAH: "Rendah" } as const;
export type Prioritas = keyof typeof PRIORITAS;
export const DAFTAR_PRIORITAS = Object.keys(PRIORITAS) as Prioritas[];
export const BELUM_DINILAI = "Belum dinilai";
export const ARTI_PRIORITAS: Record<Prioritas, string> = {
  TINGGI: "Disyaratkan aturan atau akreditasi, atau layanannya tidak bisa berjalan tanpa tenaga terlatih",
  SEDANG: "Layanan berjalan, tetapi tenaga terlatihnya masih kurang",
  RENDAH: "Pengembangan kemampuan, tidak menghambat layanan",
};

export const STATUS_PESERTA = { BELUM: "Belum", DIJADWALKAN: "Dijadwalkan", SUDAH: "Sudah", TIDAK_BERSEDIA: "Tidak bersedia" } as const;
export type StatusPeserta = keyof typeof STATUS_PESERTA;
export const DAFTAR_STATUS_PESERTA = Object.keys(STATUS_PESERTA) as StatusPeserta[];
export const ARTI_STATUS_PESERTA: Record<StatusPeserta, string> = {
  BELUM: "Direncanakan, belum dilatih",
  DIJADWALKAN: "Sudah ada tempat dan waktunya",
  SUDAH: "Selesai pelatihan",
  TIDAK_BERSEDIA: "Menolak atau belum siap, tidak dihitung sebagai kekurangan",
};

/** Panjang kolom di DB, dan jumlah orang terbanyak dalam sekali simpan. */
export const BATAS_PELATIHAN = { nama: 200, keterangan: 500, catatan: 300, sekaligus: 200 } as const;
