/**
 * KATALOG MODUL — sumber kebenaran RBAC (di kode, bukan DB).
 *
 * Setiap modul = area fitur/rute yang dilindungi izin. DB hanya menyimpan GRANT
 * (peran → moduleKey:action), yang divalidasi terhadap katalog ini. Menambah
 * modul = menambah entri di sini (satu PR, ter-review) — TANPA migrasi DB.
 *
 * File ini bebas server-only (dipakai juga oleh nav & UI Hak Akses). Jangan impor
 * modul Node-only di sini.
 */
import {
  Activity,
  BellRing,
  Boxes,
  CalendarCheck,
  CalendarRange,
  ClipboardCheck,
  ClipboardList,
  DoorOpen,
  FileBarChart,
  FileCheck,
  FileSignature,
  FileStack,
  Fingerprint,
  FolderCheck,
  GraduationCap,
  HandCoins,
  HeartPulse,
  History,
  Landmark,
  LayoutDashboard,
  LayoutGrid,
  ListChecks,
  NotebookPen,
  PackageSearch,
  Paperclip,
  Pill,
  ReceiptText,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
  TabletSmartphone,
  Users,
  UsersRound,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import {
  DAFTAR_KATEGORI,
  KATEGORI_FORM,
  MODUL_BERKAS_FORM_RM,
  MODUL_FORM_RM,
  MODUL_KELOLA_FORM_RM,
  MODUL_PERANGKAT_TTD,
  modulKategori,
} from "@/features/form-rm/kategori";
import {
  MODUL_KOMKEP,
  MODUL_KOMKEP_DISIPLIN,
  MODUL_KOMKEP_KEGIATAN,
  MODUL_KOMKEP_PELATIHAN,
  MODUL_KOMKEP_PENGATURAN,
  MODUL_KOMKEP_TENAGA,
} from "@/server/modules/komite-keperawatan/komkep.constants";
import { MODUL_PPRA } from "@/server/modules/ppra/ppra.constants";

export type ModuleAction = "view" | "create" | "update" | "delete" | "print";

export type AppModule = {
  /** ID stabil & unik, mis. "master.pengguna". Dipakai di grant & guard. */
  key: string;
  /** Grup tampilan (menu & matriks izin). */
  group: string;
  label: string;
  description?: string;
  icon: LucideIcon;
  /** Rute UI utama (untuk menu). Boleh kosong untuk modul non-menu. */
  navHref?: string;
  /** Prefix /api/... yang dijaga izin modul ini (untuk kontrak & uji). */
  apiPrefixes: string[];
  /** Aksi yang tersedia untuk modul ini. `view` = baseline membuka modul. */
  actions: ModuleAction[];
  order: number;
};

export const MODULES: readonly AppModule[] = [
  {
    key: "dashboard",
    group: "Dashboard",
    label: "Dashboard",
    description: "Statistik ringkas kunjungan, tren & sensus",
    icon: LayoutDashboard,
    navHref: "/dashboard",
    apiPrefixes: ["/api/dashboard"],
    actions: ["view"],
    order: 5,
  },
  {
    key: "kunjungan",
    group: "Menu",
    label: "Kunjungan Pasien",
    description: "Daftar kunjungan pasien",
    icon: Users,
    navHref: "/kunjungan",
    apiPrefixes: ["/api/kunjungan"],
    actions: ["view"],
    order: 10,
  },
  {
    key: "monitoring.antrean-bpjs",
    group: "Monitoring",
    label: "Antrean BPJS",
    description: "Monitoring Task 1–7 antrean BPJS",
    icon: ListChecks,
    navHref: "/monitoring/antrean-bpjs",
    apiPrefixes: ["/api/monitoring/antrean-bpjs"],
    actions: ["view", "update"],
    order: 20,
  },
  {
    key: "monitoring.pelayanan",
    group: "Monitoring Pelayanan",
    label: "Monitoring Pelayanan",
    description: "Kunjungan, belum final, kelengkapan diagnosa & resume",
    icon: Activity,
    navHref: "/monitoring/pelayanan/kunjungan",
    apiPrefixes: ["/api/monitoring/pelayanan"],
    actions: ["view"],
    order: 30,
  },
  {
    key: "berkas-klaim",
    group: "Berkas Klaim",
    label: "Berkas Klaim RM",
    description: "Berkas pasien final untuk klaim",
    icon: FolderCheck,
    navHref: "/berkas-klaim/rm",
    apiPrefixes: ["/api/berkas-klaim", "/api/print/simgos"],
    actions: ["view", "create", "update", "print"],
    order: 40,
  },
  // Verifikasi Klaim BPJS (docs/PRD_Verifikasi_Klaim_BPJS.md §7.6). Halaman antrean
  // /berkas-klaim/verifikasi terbuka bagi pemegang SALAH SATU dari tiga modul tahap;
  // aksi per tahap dijaga modulnya masing-masing (pemisahan tugas RM ↔ Coder ↔ Paket).
  {
    key: "berkas-klaim.verifikasi-rm",
    group: "Berkas Klaim",
    label: "Verifikasi Berkas RM (Tahap 1)",
    description: "Periksa kelengkapan berkas RM, loloskan / kirim tindak lanjut",
    icon: ClipboardCheck,
    navHref: "/berkas-klaim/verifikasi",
    apiPrefixes: ["/api/berkas-klaim/verifikasi"],
    actions: ["view", "update"],
    order: 41,
  },
  {
    key: "berkas-klaim.verifikasi-klaim",
    group: "Berkas Klaim",
    label: "Verifikasi Klaim / Coder (Tahap 2)",
    description: "Usulan koreksi koding, loloskan klaim, buka kunci FINAL",
    icon: FileCheck,
    navHref: "/berkas-klaim/verifikasi",
    apiPrefixes: ["/api/berkas-klaim/koding"],
    actions: ["view", "update"],
    order: 42,
  },
  {
    key: "berkas-klaim.paket",
    group: "Berkas Klaim",
    label: "Paket Klaim (Final)",
    description: "Sisipan dokumen, gabung PDF, cetak & kunci FINAL",
    icon: FileStack,
    navHref: "/berkas-klaim/verifikasi",
    apiPrefixes: ["/api/berkas-klaim/paket"],
    actions: ["view", "create", "print"],
    order: 43,
  },
  {
    key: "berkas-klaim.tindak-lanjut",
    group: "Berkas Klaim",
    label: "Tindak Lanjut Berkas",
    description: "Item berkas & koreksi koding yang harus dilengkapi DPJP / unit di SIMRS",
    icon: BellRing,
    navHref: "/berkas-klaim/tindak-lanjut",
    apiPrefixes: ["/api/berkas-klaim/tindak-lanjut"],
    actions: ["view", "update"],
    order: 44,
  },
  // Form RM Terpadu (docs/PRD_Form_RM_Terpadu.md §8.4): `form-rm` = SEMUA kategori
  // (grant lama tetap berlaku); `form-rm.<kategori>` = satu kategori — untuk
  // membatasi unit hanya pada formulirnya. Izin dicek per kategori form di service.
  {
    key: MODUL_FORM_RM,
    group: "Form RM",
    label: "Form RM — Semua Kategori",
    description:
      "Seluruh kategori formulir RM (mis. Instalasi RM). Untuk membatasi per unit, berikan modul kategori di bawah sebagai gantinya",
    icon: FileSignature,
    navHref: "/form-rm/pasien",
    apiPrefixes: ["/api/form-rm"],
    actions: ["view", "create", "update", "print"],
    order: 50,
  },
  ...DAFTAR_KATEGORI.map(
    (k, i): AppModule => ({
      key: modulKategori(k),
      group: "Form RM",
      label: `Form RM — ${KATEGORI_FORM[k].label}`,
      description: `Formulir kategori ${KATEGORI_FORM[k].label}: lihat, isi, simpan & finalkan, cetak`,
      icon: KATEGORI_FORM[k].ikon,
      apiPrefixes: [],
      actions: ["view", "create", "update", "print"],
      order: 50 + (i + 1) / 100,
    }),
  ),
  {
    key: MODUL_BERKAS_FORM_RM,
    group: "Form RM",
    label: "Berkas Penunjang Pasien",
    description:
      "Lihat & unggah lembar EKG, hasil rontgen, lab, dan dokumen lain di halaman pasien. Sudah termasuk dalam Semua Kategori",
    icon: Paperclip,
    apiPrefixes: ["/api/form-rm/berkas"],
    actions: ["view", "create"],
    order: 50.9,
  },
  {
    key: MODUL_KELOLA_FORM_RM,
    group: "Form RM",
    label: "Kelola Isian FINAL (Instalasi RM)",
    description: "Buka isian FINAL untuk koreksi atau batalkan isian FINAL (alasan wajib, tercatat di riwayat)",
    icon: ShieldCheck,
    apiPrefixes: [],
    actions: ["view", "update"],
    order: 51,
  },
  // Perangkat TTD siaga (docs/PRD_TTD_Perangkat_Siaga.md §7.7). Hanya mengelola
  // tablet; tidak membuka formulir/isian. Prefiks API lebih panjang dari
  // `/api/form-rm` → `moduleKeyForApiPath` memilih modul ini.
  {
    key: MODUL_PERANGKAT_TTD,
    group: "Form RM",
    label: "Perangkat TTD Siaga",
    description: "Daftarkan, pasangkan, ganti nama, dan cabut tablet/HP tanda tangan siaga",
    icon: TabletSmartphone,
    navHref: "/form-rm/perangkat",
    apiPrefixes: ["/api/form-rm/perangkat"],
    actions: ["view", "create", "update", "delete"],
    order: 52,
  },
  {
    key: "laporan",
    group: "Laporan",
    label: "Pusat Laporan",
    description: "Katalog semua laporan",
    icon: LayoutGrid,
    navHref: "/laporan",
    apiPrefixes: ["/api/laporan"],
    actions: ["view", "print"],
    order: 60,
  },
  // Data keuangan → izin terpisah dari `laporan` (least privilege). Halamannya di
  // bawah /laporan, jadi pengguna juga butuh `laporan:view` untuk masuk Pusat Laporan.
  {
    key: "laporan.pendapatan",
    group: "Laporan",
    label: "Laporan Pendapatan",
    description: "Pendapatan per unit semua layanan (data keuangan) — lihat & ekspor",
    icon: HandCoins,
    navHref: "/laporan/pendapatan-unit",
    apiPrefixes: ["/api/laporan/pendapatan-unit"],
    actions: ["view", "print"],
    order: 61,
  },
  // Nama pasien beserta diagnosanya → izin terpisah dari `laporan` (least privilege).
  // update = menentukan obat yang dihitung sebagai antibiotik.
  {
    key: MODUL_PPRA,
    group: "Laporan",
    label: "Laporan PPRA (Antibiotik)",
    description: "Resep antibiotik per pasien beserta diagnosa, tindakan, dan lama rawat (data pasien) — lihat, unduh Excel, atur daftar obat",
    icon: Pill,
    navHref: "/laporan/ppra",
    apiPrefixes: ["/api/laporan/ppra"],
    actions: ["view", "update", "print"],
    order: 61.5,
  },
  // Pemetaan ruangan → jenis pelayanan laporan RL (pengganti tabel pemetaan SIMGOS
  // yang salah isi). Mengubah angka laporan resmi → izin terpisah dari `laporan`.
  {
    key: "laporan.pemetaan-rl",
    group: "Laporan",
    label: "Pemetaan Laporan RL",
    description:
      "Lihat & ubah pemetaan ruang rawat inap → jenis pelayanan RL 3.2 dan poliklinik/IGD → jenis kegiatan RL 3.5, pemeriksaan lab → baris RL 3.8, tindakan & diagnosa poliklinik gigi → baris RL 3.11, cara bayar → baris RL 3.19, serta jumlah tempat tidur RL 1.2 & RL 3.1 (memengaruhi angka laporan resmi)",
    icon: SlidersHorizontal,
    apiPrefixes: ["/api/laporan/rl32/pemetaan", "/api/laporan/rl35/pemetaan", "/api/laporan/rl38/pemetaan", "/api/laporan/rl311/pemetaan", "/api/laporan/rl31/tempat-tidur", "/api/laporan/rl319/pemetaan"],
    actions: ["view", "update"],
    order: 62,
  },
  {
    key: "inventaris",
    group: "Inventarisasi Barang",
    label: "Dashboard Inventaris",
    description: "Analitik & tren aset barang",
    icon: Boxes,
    navHref: "/inventaris",
    apiPrefixes: ["/api/inventaris/dashboard"],
    actions: ["view"],
    order: 70,
  },
  {
    key: "inventaris.barang",
    group: "Inventarisasi Barang",
    label: "Master Barang",
    description: "Data seluruh unit aset (CRUD, import, cetak)",
    icon: PackageSearch,
    navHref: "/inventaris/barang",
    apiPrefixes: ["/api/inventaris/barang"],
    actions: ["view", "create", "update", "delete", "print"],
    order: 71,
  },
  {
    key: "inventaris.kir",
    group: "Inventarisasi Barang",
    label: "KIR & BAST",
    description:
      "Kartu Inventaris Ruangan & Berita Acara Serah Terima Barang + cetak resmi; QR publik daftar barang (cetak = lihat/cetak label, ubah = terbitkan/nonaktifkan/ganti tautan)",
    icon: ClipboardList,
    navHref: "/inventaris/kir",
    apiPrefixes: ["/api/inventaris/kir"],
    actions: ["view", "print", "update"],
    order: 72,
  },
  {
    key: "inventaris.pemeliharaan",
    group: "Inventarisasi Barang",
    label: "Pemeliharaan Barang",
    description: "Checklist & riwayat perawatan/pengecekan aset",
    icon: Wrench,
    navHref: "/inventaris/pemeliharaan",
    apiPrefixes: ["/api/inventaris/pemeliharaan"],
    actions: ["view", "create", "update"],
    order: 73,
  },
  {
    key: "inventaris.pengaturan",
    group: "Inventarisasi Barang",
    label: "Pengaturan Inventaris",
    description: "Satuan, kondisi, sumber anggaran, kategori & ruangan",
    icon: SlidersHorizontal,
    navHref: "/inventaris/pengaturan",
    apiPrefixes: ["/api/inventaris/pengaturan"],
    actions: ["view", "update"],
    order: 74,
  },
  {
    key: "rekap-klaim",
    group: "Rekap Klaim BPJS",
    label: "Dashboard Rekap Klaim",
    description: "Ringkasan dana klaim INA-CBG's & rujukan ambulans",
    icon: Landmark,
    navHref: "/rekap-klaim",
    apiPrefixes: ["/api/rekap-klaim/dashboard"],
    actions: ["view"],
    order: 80,
  },
  {
    key: "rekap-klaim.data",
    group: "Rekap Klaim BPJS",
    label: "Data Klaim",
    description: "Entri klaim & potongan (CRUD, import, cetak)",
    icon: ReceiptText,
    navHref: "/rekap-klaim/data",
    apiPrefixes: ["/api/rekap-klaim/klaim", "/api/rekap-klaim/potongan", "/api/rekap-klaim/status", "/api/rekap-klaim/import"],
    actions: ["view", "create", "update", "delete", "print"],
    order: 81,
  },
  {
    key: "rekap-klaim.laporan",
    group: "Rekap Klaim BPJS",
    label: "Laporan & Rekapitulasi",
    description: "Rekap per tahun, pending, rujukan & export Excel/PDF",
    icon: FileBarChart,
    navHref: "/rekap-klaim/laporan",
    apiPrefixes: ["/api/rekap-klaim/laporan"],
    actions: ["view", "print"],
    order: 82,
  },
  {
    key: "rekap-klaim.audit",
    group: "Rekap Klaim BPJS",
    label: "Audit Trail Klaim",
    description: "Riwayat perubahan data klaim (read-only)",
    icon: History,
    navHref: "/rekap-klaim/audit",
    apiPrefixes: ["/api/rekap-klaim/audit"],
    actions: ["view"],
    order: 83,
  },
  {
    key: "audit-rme",
    group: "Audit Trail RME",
    label: "Audit Trail RME",
    description: "Log aktivitas rekam medis elektronik (read-only) — timeline, tren & kepatuhan",
    icon: Fingerprint,
    navHref: "/audit-rme",
    apiPrefixes: ["/api/audit-rme"],
    actions: ["view", "print"],
    order: 85,
  },
  // Audit Surat Kontrol (docs/audit-surat-kontrol.md): data BPJS & jadwal pasien →
  // izin terpisah dari `audit-rme` (least privilege). print = ekspor Excel.
  {
    key: "audit-rme.surat-kontrol",
    group: "Audit Trail RME",
    label: "Audit Surat Kontrol",
    description: "Verifikasi Surat Kontrol & SPRI BPJS terhadap jadwal SIMRS (read-only) — lihat & ekspor Excel",
    icon: CalendarCheck,
    navHref: "/audit-rme/surat-kontrol",
    apiPrefixes: ["/api/audit-rme/surat-kontrol"],
    actions: ["view", "print"],
    order: 86,
  },
  // BCKH — Buku Catatan Kegiatan Harian (docs/PRD_Modul_BCKH.md §3). Catatan hanya bisa
  // diubah pemiliknya (`bckh`); API GET menerima `?u=` → profil orang lain dijaga
  // `bckh.tim` di service (hanya-lihat). Pengaturan kop & "Mengetahui" terpisah.
  {
    key: "bckh",
    group: "BCKH",
    label: "Catatan Kegiatan Saya",
    description: "Isi & kelola catatan kegiatan harian sendiri, log pengisian, dasbor, unduh Laporan Kinerja Harian",
    icon: NotebookPen,
    navHref: "/bckh",
    apiPrefixes: ["/api/bckh"],
    actions: ["view", "update", "print"],
    order: 87,
  },
  // Atasan langsung & direktur "Mengetahui" (PRD §15.3): bawahan = pegawai yang memilih
  // akunnya (direktur: semua). update = setujui/tolak/batalkan + TTD; print = unduh laporan bawahan.
  {
    key: "bckh.persetujuan",
    group: "BCKH",
    label: "Pegawai & Persetujuan",
    description: "Atasan: lihat pegawai bawahan & profil BCKH-nya, setujui & tanda tangani laporan kinerja yang diajukan (atasan langsung / Mengetahui)",
    icon: FileSignature,
    navHref: "/bckh/persetujuan",
    apiPrefixes: ["/api/bckh/persetujuan"],
    actions: ["view", "update", "print"],
    order: 87.5,
  },
  {
    key: "bckh.tim",
    group: "BCKH",
    label: "BCKH Tim (Atasan)",
    description: "Pantau catatan kegiatan pegawai lain (hanya-lihat) & unduh laporan kinerja mereka",
    icon: UsersRound,
    navHref: "/bckh/tim",
    apiPrefixes: ["/api/bckh/tim"],
    actions: ["view", "print"],
    order: 88,
  },
  {
    key: "bckh.pengaturan",
    group: "BCKH",
    label: "Pengaturan Laporan BCKH",
    description: "Kop sampul & penandatangan \"Mengetahui\" Laporan Kinerja Harian (tercatat di audit)",
    icon: SlidersHorizontal,
    apiPrefixes: ["/api/bckh/pengaturan"],
    actions: ["view", "update"],
    order: 89,
  },
  // Komite Keperawatan (docs/PRD_Modul_Komite_Keperawatan.md §5). Dashboard hanya
  // angka; nama & NIP pegawai hanya lewat `.tenaga`.
  {
    key: MODUL_KOMKEP,
    group: "Komite Keperawatan",
    label: "Dashboard & Laporan Tahunan",
    description:
      "Rekap status SIP perawat & bidan, kepatuhan per unit, dan laporan setahun (angka saja, tanpa nama); print = unduh laporannya",
    icon: HeartPulse,
    navHref: "/komite-keperawatan",
    apiPrefixes: ["/api/komite-keperawatan"],
    actions: ["view", "print"],
    order: 89.2,
  },
  {
    key: MODUL_KOMKEP_TENAGA,
    group: "Komite Keperawatan",
    label: "Data Tenaga & SIP",
    description: "Nama, NIP, STR/SIP & pengurusannya; impor dan ekspor",
    icon: Users,
    navHref: "/komite-keperawatan/tenaga",
    apiPrefixes: ["/api/komite-keperawatan/tenaga"],
    actions: ["view", "create", "update", "delete", "print"],
    order: 89.4,
  },
  {
    key: MODUL_KOMKEP_PELATIHAN,
    group: "Komite Keperawatan",
    label: "Kebutuhan Pelatihan",
    description: "Pelatihan yang dibutuhkan, prioritasnya, dan siapa yang sudah atau belum dilatih (nama, profesi & unit saja)",
    icon: GraduationCap,
    navHref: "/komite-keperawatan/pelatihan",
    apiPrefixes: ["/api/komite-keperawatan/pelatihan"],
    actions: ["view", "create", "update", "delete"],
    order: 89.42,
  },
  {
    key: MODUL_KOMKEP_KEGIATAN,
    group: "Komite Keperawatan",
    label: "Program Kerja, Rapat & Dokumen",
    description: "Jadwal kegiatan setahun dan pelaksanaannya, rapat dan notulanya, evaluasi bulanan, dan semua berkas komite",
    icon: CalendarRange,
    navHref: "/komite-keperawatan/program-kerja",
    apiPrefixes: ["/api/komite-keperawatan/program-kerja", "/api/komite-keperawatan/rapat", "/api/komite-keperawatan/dokumen"],
    actions: ["view", "create", "update", "delete", "print"],
    order: 89.45,
  },
  {
    key: MODUL_KOMKEP_DISIPLIN,
    group: "Komite Keperawatan",
    label: "Etik & Disiplin (terbatas)",
    description:
      "Tindakan disiplin di Data Tenaga (perlu izin Data Tenaga & SIP juga), serta rapat dan dokumen terbatas dan rincian kasus etik; print = bagian disiplin di unduhan laporan",
    icon: Scale,
    // Bukan halaman sendiri: menambah isi yang terlihat di Data Tenaga, Program Kerja, Rapat, Dokumen, dan Laporan.
    apiPrefixes: ["/api/komite-keperawatan/disiplin"],
    actions: ["view", "create", "update", "delete", "print"],
    order: 89.5,
  },
  {
    key: MODUL_KOMKEP_PENGATURAN,
    group: "Komite Keperawatan",
    label: "Pengaturan Komite Keperawatan",
    description: "Unit penempatan, ambang \"Segera berakhir\" & penandatangan laporan",
    icon: SlidersHorizontal,
    navHref: "/komite-keperawatan/pengaturan",
    apiPrefixes: ["/api/komite-keperawatan/pengaturan"],
    actions: ["view", "update"],
    order: 89.6,
  },
  {
    key: "master.pengguna",
    group: "Master",
    label: "Pengguna",
    description: "Kelola akun & data pengguna",
    icon: UsersRound,
    navHref: "/master/pengguna",
    apiPrefixes: ["/api/master/pengguna"],
    actions: ["view", "create", "update", "delete"],
    order: 90,
  },
  {
    key: "master.peran",
    group: "Master",
    label: "Peran & Hak Akses",
    description: "Peran dan izin akses per modul",
    icon: ShieldCheck,
    navHref: "/master/peran",
    apiPrefixes: ["/api/master/peran"],
    actions: ["view", "create", "update", "delete"],
    order: 91,
  },
  {
    key: "master.ruangan",
    group: "Master",
    label: "Mapping Ruangan",
    description: "Pejabat per ruangan (Kepala Ruangan = penandatangan Bukti Pelayanan)",
    icon: DoorOpen,
    navHref: "/master/ruangan",
    apiPrefixes: ["/api/master/ruangan"],
    actions: ["view", "update"],
    order: 92,
  },
] as const;

const BY_KEY = new Map(MODULES.map((m) => [m.key, m]));

export const MODULE_KEYS: readonly string[] = MODULES.map((m) => m.key);

export function getModule(key: string): AppModule | undefined {
  return BY_KEY.get(key);
}

/** Validasi pasangan modul+aksi terhadap katalog (buang grant usang saat resolusi). */
export function isValidModuleAction(key: string, action: string): boolean {
  const m = BY_KEY.get(key);
  return !!m && (m.actions as readonly string[]).includes(action);
}

/** Prefix API → moduleKey (prefix terpanjang menang). Untuk kontrak & uji CI. */
export function moduleKeyForApiPath(pathname: string): string | null {
  let best: { key: string; len: number } | null = null;
  for (const m of MODULES) {
    for (const p of m.apiPrefixes) {
      if ((pathname === p || pathname.startsWith(p + "/")) && (!best || p.length > best.len)) {
        best = { key: m.key, len: p.length };
      }
    }
  }
  return best?.key ?? null;
}
