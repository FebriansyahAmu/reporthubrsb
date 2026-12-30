import {
  Activity,
  BellRing,
  Boxes,
  CalendarCheck,
  CalendarClock,
  CalendarRange,
  ClipboardCheck,
  ClipboardList,
  DoorOpen,
  FileBarChart,
  FileSignature,
  Fingerprint,
  FolderCheck,
  FolderOpen,
  GraduationCap,
  HeartPulse,
  History,
  Hourglass,
  Landmark,
  LayoutDashboard,
  LayoutGrid,
  ListChecks,
  NotebookPen,
  PackageSearch,
  ReceiptText,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Stethoscope,
  TabletSmartphone,
  UsersRound,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { MODUL_AKSES_FORM_RM, MODUL_FORM_RM, MODUL_PERANGKAT_TTD } from "@/features/form-rm/kategori";
import {
  MODUL_KOMKEP,
  MODUL_KOMKEP_KEGIATAN,
  MODUL_KOMKEP_PELATIHAN,
  MODUL_KOMKEP_PENGATURAN,
  MODUL_KOMKEP_TENAGA,
} from "@/server/modules/komite-keperawatan/komkep.constants";

/**
 * TAKSONOMI MODUL (workspace) — struktur navigasi "per modul".
 *
 * Aplikasi dibagi menjadi beberapa modul kerja yang saling terisolasi: pengguna
 * memilih satu modul lewat switcher, lalu sidebar HANYA menampilkan halaman modul
 * itu. Modul admin (Master) dipisah — diakses lewat ikon Pengaturan, tidak ikut di
 * dropdown modul kerja.
 *
 * File ini bebas server-only (dipakai komponen client). Akses nyata tetap
 * ditegakkan guard halaman/API terhadap `moduleKey` (lihat src/server/rbac/*).
 */
export type WorkspaceItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  description?: string;
  /** Kunci modul RBAC yang mengatur akses item ini (lihat src/server/rbac/modules.ts). */
  moduleKey: string;
  /** Modul alternatif: item tampil bila SALAH SATU (termasuk `moduleKey`) diizinkan. */
  anyOf?: readonly string[];
};

export type Workspace = {
  /** ID stabil workspace (untuk switcher & pencocokan rute). */
  key: string;
  label: string;
  icon: LucideIcon;
  description?: string;
  /** True untuk area admin (Master) — dipisah dari dropdown modul kerja. */
  admin?: boolean;
  items: WorkspaceItem[];
};

export const WORKSPACES: Workspace[] = [
  {
    key: "dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    description: "Statistik ringkas kunjungan, tren & sensus",
    items: [
      {
        href: "/dashboard",
        label: "Ringkasan Statistik",
        icon: LayoutDashboard,
        description: "Statistik ringkas kunjungan, tren & sensus",
        moduleKey: "dashboard",
      },
    ],
  },
  {
    key: "monitoring-pelayanan",
    label: "Monitoring Pelayanan",
    icon: Activity,
    description: "Kunjungan pasien, kelengkapan diagnosa & resume",
    items: [
      {
        href: "/monitoring/pelayanan/kunjungan",
        label: "Kunjungan & Lama Rawat",
        icon: Activity,
        description: "Kunjungan & lama rawat per rentang waktu",
        moduleKey: "monitoring.pelayanan",
      },
      {
        href: "/monitoring/pelayanan/belum-final",
        label: "Belum Difinalkan",
        icon: Hourglass,
        description: "Kunjungan belum ditutup (KELUAR kosong)",
        moduleKey: "monitoring.pelayanan",
      },
      {
        href: "/monitoring/pelayanan/diagnosa",
        label: "Kelengkapan Diagnosa",
        icon: Stethoscope,
        description: "Kunjungan final tanpa diagnosa / ICD",
        moduleKey: "monitoring.pelayanan",
      },
      {
        href: "/monitoring/pelayanan/resume",
        label: "Kelengkapan Resume",
        icon: ClipboardList,
        description: "Kunjungan final tanpa resume medis",
        moduleKey: "monitoring.pelayanan",
      },
    ],
  },
  {
    key: "monitoring-antrean-mjkn",
    label: "Monitoring Antrean MJKN",
    icon: ListChecks,
    description: "Monitoring Task 1–7 antrean Mobile JKN / BPJS",
    items: [
      {
        href: "/monitoring/antrean-bpjs",
        label: "Antrean BPJS",
        icon: ListChecks,
        description: "Monitoring Task 1–7 antrean BPJS",
        moduleKey: "monitoring.antrean-bpjs",
      },
    ],
  },
  {
    key: "berkas-klaim",
    label: "Berkas & Klaim",
    icon: FolderCheck,
    description: "Berkas pasien final, verifikasi & paket klaim BPJS",
    items: [
      {
        href: "/berkas-klaim/rm",
        label: "Berkas Klaim RM",
        icon: FolderCheck,
        description: "Berkas pasien final untuk klaim",
        moduleKey: "berkas-klaim",
      },
      {
        href: "/berkas-klaim/verifikasi",
        label: "Verifikasi Klaim",
        icon: ClipboardCheck,
        description: "Antrean verifikasi berkas RM, koding & paket klaim BPJS",
        moduleKey: "berkas-klaim.verifikasi-rm",
        anyOf: ["berkas-klaim.verifikasi-klaim", "berkas-klaim.paket"],
      },
      {
        href: "/berkas-klaim/tindak-lanjut",
        label: "Tindak Lanjut Berkas",
        icon: BellRing,
        description: "Item berkas & koreksi koding yang harus dilengkapi DPJP / unit",
        moduleKey: "berkas-klaim.tindak-lanjut",
        // Verifikator RM & coder memantau semua tindak lanjut yang dikirim tahapnya.
        anyOf: ["berkas-klaim.verifikasi-rm", "berkas-klaim.verifikasi-klaim"],
      },
    ],
  },
  {
    key: "laporan",
    label: "Laporan",
    icon: LayoutGrid,
    description: "Katalog semua laporan",
    items: [
      {
        href: "/laporan",
        label: "Pusat Laporan",
        icon: LayoutGrid,
        description: "Katalog semua laporan",
        moduleKey: "laporan",
      },
    ],
  },
  {
    key: "form-rm",
    label: "Form RM",
    icon: FileSignature,
    description: "Isi formulir rekam medis per pasien",
    items: [
      // Item pertama = halaman yang terbuka saat modul dipilih. Per Pasien pintu
      // utama; Katalog Formulir cadangan untuk pekerjaan per formulir.
      {
        href: "/form-rm/pasien",
        label: "Per Pasien",
        icon: UsersRound,
        description: "Daftar pasien & kelengkapan formulir RM",
        moduleKey: MODUL_FORM_RM,
        anyOf: MODUL_AKSES_FORM_RM,
      },
      {
        href: "/form-rm/riwayat",
        label: "Riwayat Pengisian",
        icon: History,
        description: "Isian Form RM per rentang tanggal",
        moduleKey: MODUL_FORM_RM,
        anyOf: MODUL_AKSES_FORM_RM,
      },
      {
        href: "/form-rm",
        label: "Katalog Formulir",
        icon: FileSignature,
        description: "Pilih formulir, lalu pilih pasien",
        moduleKey: MODUL_FORM_RM,
        anyOf: MODUL_AKSES_FORM_RM,
      },
      {
        href: "/form-rm/perangkat",
        label: "Perangkat TTD",
        icon: TabletSmartphone,
        description: "Tablet/HP tanda tangan siaga",
        moduleKey: MODUL_PERANGKAT_TTD,
      },
    ],
  },
  {
    key: "inventarisasi",
    label: "Inventarisasi Barang",
    icon: Boxes,
    description: "Manajemen aset & barang RSUD",
    items: [
      {
        href: "/inventaris",
        label: "Dashboard Inventaris",
        icon: LayoutDashboard,
        description: "Analitik & tren aset",
        moduleKey: "inventaris",
      },
      {
        href: "/inventaris/barang",
        label: "Master Barang",
        icon: PackageSearch,
        description: "Data seluruh unit aset",
        moduleKey: "inventaris.barang",
      },
      {
        href: "/inventaris/kir",
        label: "KIR & BAST",
        icon: ClipboardList,
        description: "Kartu Inventaris Ruangan & Berita Acara Serah Terima",
        moduleKey: "inventaris.kir",
      },
      {
        href: "/inventaris/pemeliharaan",
        label: "Pemeliharaan",
        icon: Wrench,
        description: "Checklist & riwayat perawatan aset",
        moduleKey: "inventaris.pemeliharaan",
      },
      {
        href: "/inventaris/pengaturan",
        label: "Pengaturan",
        icon: SlidersHorizontal,
        description: "Satuan, kondisi, sumber anggaran, kategori & ruangan",
        moduleKey: "inventaris.pengaturan",
      },
    ],
  },
  {
    key: "rekap-klaim",
    label: "Rekap Klaim BPJS",
    icon: Landmark,
    description: "Rekapitulasi dana klaim INA-CBG's & rujukan ambulans",
    items: [
      {
        href: "/rekap-klaim",
        label: "Dashboard Rekap",
        icon: LayoutDashboard,
        description: "Ringkasan dana klaim, pending & potongan",
        moduleKey: "rekap-klaim",
      },
      {
        href: "/rekap-klaim/data",
        label: "Data Klaim",
        icon: ReceiptText,
        description: "Entri klaim & potongan",
        moduleKey: "rekap-klaim.data",
      },
      {
        href: "/rekap-klaim/laporan",
        label: "Laporan & Rekapitulasi",
        icon: FileBarChart,
        description: "Rekap per tahun, pending, rujukan & export",
        moduleKey: "rekap-klaim.laporan",
      },
      {
        href: "/rekap-klaim/audit",
        label: "Audit Trail",
        icon: History,
        description: "Riwayat perubahan data klaim",
        moduleKey: "rekap-klaim.audit",
      },
    ],
  },
  {
    key: "audit-rme",
    label: "Audit Trail RME",
    icon: Fingerprint,
    description: "Log aktivitas rekam medis elektronik (read-only)",
    items: [
      {
        href: "/audit-rme",
        label: "Audit Trail RME",
        icon: Fingerprint,
        description: "Timeline aktivitas RME, tren & kepatuhan",
        moduleKey: "audit-rme",
      },
      {
        href: "/audit-rme/surat-kontrol",
        label: "Audit Surat Kontrol",
        icon: CalendarCheck,
        description: "Terbit saat pulang, Kontrol = SEP & jadwal BPJS vs SIMRS",
        moduleKey: "audit-rme.surat-kontrol",
      },
    ],
  },
  {
    key: "bckh",
    label: "BCKH",
    icon: NotebookPen,
    description: "Buku Catatan Kegiatan Harian & Laporan Kinerja Harian",
    items: [
      {
        href: "/bckh",
        label: "Profil Saya",
        icon: NotebookPen,
        description: "Catatan kegiatan harian, log pengisian, dasbor & laporan",
        moduleKey: "bckh",
      },
      {
        href: "/bckh/tim",
        label: "Tim",
        icon: UsersRound,
        description: "Pantau catatan kegiatan pegawai (hanya-lihat)",
        moduleKey: "bckh.tim",
      },
      {
        href: "/bckh/persetujuan",
        label: "Pegawai & Persetujuan",
        icon: FileSignature,
        description: "Tanda tangani laporan bawahan, riwayat & pegawai saya",
        moduleKey: "bckh.persetujuan",
      },
    ],
  },
  {
    key: "komite-keperawatan",
    label: "Komite Keperawatan",
    icon: HeartPulse,
    description: "Kredensialing perawat & bidan, program kerja, rapat & dokumen komite",
    items: [
      {
        href: "/komite-keperawatan",
        label: "Dashboard",
        icon: LayoutDashboard,
        description: "Status SIP, kepatuhan per unit & data yang perlu dilengkapi",
        moduleKey: MODUL_KOMKEP,
      },
      {
        href: "/komite-keperawatan/tenaga",
        label: "Daftar Tenaga",
        icon: UsersRound,
        description: "Cari & saring perawat dan bidan menurut status kredensialing",
        moduleKey: MODUL_KOMKEP_TENAGA,
      },
      {
        href: "/komite-keperawatan/pelatihan",
        label: "Pelatihan",
        icon: GraduationCap,
        description: "Kebutuhan pelatihan, prioritasnya & siapa yang belum dilatih",
        moduleKey: MODUL_KOMKEP_PELATIHAN,
      },
      {
        href: "/komite-keperawatan/program-kerja",
        label: "Program Kerja",
        icon: CalendarRange,
        description: "Jadwal kegiatan setahun, pelaksanaan, capaian & evaluasi bulanan",
        moduleKey: MODUL_KOMKEP_KEGIATAN,
      },
      {
        href: "/komite-keperawatan/rapat",
        label: "Rapat",
        icon: CalendarClock,
        description: "Jadwal rapat, notula, dan tindak lanjutnya",
        moduleKey: MODUL_KOMKEP_KEGIATAN,
      },
      {
        href: "/komite-keperawatan/dokumen",
        label: "Dokumen",
        icon: FolderOpen,
        description: "SK, surat, laporan, undangan & berkas kegiatan komite",
        moduleKey: MODUL_KOMKEP_KEGIATAN,
      },
      {
        href: "/komite-keperawatan/laporan",
        label: "Laporan",
        icon: FileBarChart,
        description: "Rekap setahun: tenaga, SIP, rapat & program kerja, siap diunduh",
        moduleKey: MODUL_KOMKEP,
      },
      {
        href: "/komite-keperawatan/pengaturan",
        label: "Pengaturan",
        icon: SlidersHorizontal,
        description: "Unit penempatan & penandatangan laporan",
        moduleKey: MODUL_KOMKEP_PENGATURAN,
      },
    ],
  },
  {
    key: "master",
    label: "Master",
    icon: Settings,
    description: "Pengaturan pengguna & hak akses",
    admin: true,
    items: [
      {
        href: "/master/pengguna",
        label: "Pengguna",
        icon: UsersRound,
        description: "Kelola akun & data pengguna",
        moduleKey: "master.pengguna",
      },
      {
        href: "/master/peran",
        label: "Peran & Hak Akses",
        icon: ShieldCheck,
        description: "Peran dan izin akses per modul",
        moduleKey: "master.peran",
      },
      {
        href: "/master/ruangan",
        label: "Mapping Ruangan",
        icon: DoorOpen,
        description: "Pejabat per ruangan (Kepala Ruangan, Ketua Tim, dll)",
        moduleKey: "master.ruangan",
      },
    ],
  },
];

/** Item yang boleh dilihat dalam sebuah workspace, berdasarkan modul yang diizinkan. */
export function allowedItems(ws: Workspace, allowed: ReadonlySet<string>): WorkspaceItem[] {
  return ws.items.filter((i) => allowed.has(i.moduleKey) || (i.anyOf?.some((k) => allowed.has(k)) ?? false));
}

/** Workspace yang punya minimal satu item yang boleh diakses (item sudah terfilter). */
export function visibleWorkspaces(allowed: ReadonlySet<string>): Workspace[] {
  return WORKSPACES.map((w) => ({ ...w, items: allowedItems(w, allowed) })).filter(
    (w) => w.items.length > 0,
  );
}

/**
 * Halaman pertama yang boleh dibuka: item pertama dari workspace kerja pertama
 * (urutan menu), lalu area admin (Master) bila hanya itu yang diizinkan.
 * null = peran belum diberi akses modul apa pun.
 */
export function halamanAwal(allowed: ReadonlySet<string>): string | null {
  const ws = visibleWorkspaces(allowed);
  const kerja = ws.find((w) => !w.admin) ?? ws[0];
  return kerja?.items[0]?.href ?? null;
}

/** Cari kunci workspace pemilik sebuah rute (prefix item terpanjang menang). */
export function workspaceKeyForPath(pathname: string): string | null {
  let best: { key: string; len: number } | null = null;
  for (const w of WORKSPACES) {
    for (const it of w.items) {
      if (
        (pathname === it.href || pathname.startsWith(it.href + "/")) &&
        (!best || it.href.length > best.len)
      ) {
        best = { key: w.key, len: it.href.length };
      }
    }
  }
  return best?.key ?? null;
}
