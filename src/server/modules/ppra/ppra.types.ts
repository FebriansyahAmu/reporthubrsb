import type { LayananPpra } from "./ppra.constants";

/** Satu barang obat di SIMGOS (`inventory.barang`). Tiap pengadaan = barang baru. */
export type ObatSimgos = {
  id: number;
  nama: string;
  kategori: string;
  generik: string;
  aktif: boolean;
  /** Bertanda "Antibiotik" di penggolongan barang SIMGOS (jarang diisi). */
  bertanda: boolean;
};

/** `cek`: namanya mirip antibiotik tetapi zatnya tidak dikenali; belum dihitung sampai ditentukan petugas. */
export type StatusObat = "dihitung" | "cek" | "tidak";

export type ObatDinilai = ObatSimgos & {
  /** ID di `ZAT`, `ZAT_LAIN`, atau null bila bukan antibiotik. */
  zat: string | null;
  /** Ada di daftar 22 obat PPRA (menurut zat, bentuk, dan kekuatannya). */
  daftar: boolean;
  status: StatusObat;
  /** Status tanpa pengaturan petugas. */
  bawaan: StatusObat;
};

/** Pengaturan petugas per ID barang: true = dihitung, false = tidak. */
export type PetaObat = ReadonlyMap<number, boolean>;

/** Satu item resep apa adanya, sebelum dipilah. */
export type ItemResep = {
  id: string;
  resep: string;
  /** "YYYY-MM-DD HH:mm" */
  tanggal: string;
  barang: number;
  nopen: string;
  norm: number;
  /** ID `master.dokter` DPJP pasien, menurut kunjungan tempat resep ditulis; 0 = tidak tercatat. */
  dpjp: number;
  jk: number;
  ruangan: string;
  /** Teks bebas dokter apa adanya: "500 mg", "2x1", "-". */
  dosis: string;
  /** "per 12 jam" dan "Oral"; kosong bila tidak dipilih. */
  frekuensi: string;
  rute: string;
  keterangan: string;
  statusResep: number;
  /** Item dihapus dari resep dan farmasi tidak menyerahkannya. */
  itemDihapus: boolean;
  /** Kunjungan atau pendaftarannya dibatalkan. */
  kunjunganBatal: boolean;
};

export type KunjunganInap = { nopen: string; nomor: string; masuk: string; keluar: string | null };
export type RawatInap = { masuk: string; keluar: string | null; los: number | null };

/** Satu baris diagnosa atau prosedur rekam medis. */
export type BarisKode = { nopen: string; jenis: "diagnosa" | "tindakan"; kode: string; teks: string; utama: boolean; grouper: boolean };

export type BarisPpra = {
  id: string;
  tanggal: string;
  obat: string;
  /** Seperti ditulis dokter; kosong = tidak ditulis. */
  dosis: string;
  aturanPakai: string;
  pasien: string;
  norm: string;
  dpjp: string;
  layanan: LayananPpra | null;
  ruangan: string;
  tindakan: string[];
  diagnosa: string[];
  /** Rawat inap: tanggal masuk & keluar. `keluar` null dengan `masuk` terisi = masih dirawat. */
  masuk: string | null;
  keluar: string | null;
  los: number | null;
};

export type RingkasPpra = {
  /** Item, resep, dan pasien sesuai saringan yang terpasang. */
  item: number;
  resep: number;
  pasien: number;
  /** Item yang dosisnya tidak ditulis dokter. */
  tanpaDosis: number;
  /** Item per layanan (mengikuti saringan obat) dan per zat (mengikuti saringan layanan). */
  layanan: Record<LayananPpra | "semua", number>;
  obat: { id: string; nama: string; item: number }[];
};

/** Item pada periode yang tidak masuk laporan, beserta sebabnya. */
export type LuarPpra = {
  batal: number;
  ditulisUlang: number;
  dihapus: number;
  /** Obat mirip antibiotik yang belum ditentukan petugas. */
  cek: { nama: string; item: number }[];
};

export type PpraResult = {
  periode: { from: string; to: string; berjalan: boolean };
  judulPeriode: string;
  updatedAt: string;
  petaSiap: boolean;
  ringkas: RingkasPpra;
  luar: LuarPpra;
  halaman: { ke: number; ukuran: number; jumlah: number };
  baris: BarisPpra[];
};

export type ItemPetaObat = Pick<ObatDinilai, "id" | "nama" | "kategori" | "aktif" | "zat" | "daftar" | "status" | "bawaan"> & {
  /** Item resep setahun terakhir. */
  pemakaian: number;
  diaturOleh: string | null;
  diaturAt: string | null;
};
export type DaftarObatPpra = { siap: boolean; obat: ItemPetaObat[] };
