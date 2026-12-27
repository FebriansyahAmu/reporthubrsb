import {
  CalendarRange,
  Check,
  CircleAlert,
  CircleDashed,
  CircleDot,
  CircleSlash,
  ClipboardCheck,
  File,
  FileText,
  Images,
  Mail,
  MailOpen,
  Minus,
  NotebookPen,
  Presentation,
  Stamp,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { CSSProperties } from "react";
import { ApiError } from "@/lib/api-client";
import type { JenisDokumen, KeadaanJadwal, KelompokProker } from "@/server/modules/komite-keperawatan/komkep.proker.constants";

export const PATH_PROKER = "/komite-keperawatan/program-kerja";
export const PATH_DOKUMEN = "/komite-keperawatan/dokumen";
export const PATH_DOKUMEN_TERHAPUS = `${PATH_DOKUMEN}/terhapus`;
export const API_PROKER = "/api/komite-keperawatan/program-kerja";
export const API_DOKUMEN = "/api/komite-keperawatan/dokumen";

/** Izin pembuka halaman; batas per kegiatan dan per dokumen datang bersama datanya. */
export type BolehKegiatan = { buat: boolean; ubah: boolean; hapus: boolean; cetak: boolean; disiplin: boolean };

/** Server menolak karena program kerjanya sudah ditetapkan dan alasannya belum ditulis. */
export const dimintaAlasan = (e: unknown): boolean =>
  e instanceof ApiError && Boolean((e.details as { fieldErrors?: { alasan?: string[] } } | undefined)?.fieldErrors?.alasan?.length);

const WARNA: Record<KelompokProker | "KOMITE", string> = {
  KOMITE: "var(--foreground)",
  UMUM: "var(--subkomite-umum)",
  KREDENSIAL: "var(--subkomite-kredensial)",
  MUTU: "var(--subkomite-mutu)",
  ETIK: "var(--subkomite-etik)",
};
/** Pasang di pembungkus; isinya memakai `bg-(--warna)`, `text-(--warna)`, atau tint `/12`. null = seluruh komite. */
export const warnaKelompok = (k: KelompokProker | null) => ({ "--warna": WARNA[k ?? "KOMITE"] }) as CSSProperties;

/** Ikon dan lencana tiap keadaan jadwal. Warna selalu ditemani ikon dan teks. */
export const TAMPILAN_KEADAAN: Record<KeadaanJadwal, { ikon: LucideIcon; lencana: "success" | "info" | "warning" | "danger" | "outline" | "secondary" }> = {
  SELESAI: { ikon: Check, lencana: "success" },
  NIHIL: { ikon: CircleSlash, lencana: "success" },
  BULAN_INI: { ikon: CircleDot, lencana: "info" },
  TERLEWAT: { ikon: CircleAlert, lencana: "danger" },
  DIRENCANAKAN: { ikon: CircleDashed, lencana: "outline" },
  TIDAK: { ikon: Minus, lencana: "secondary" },
};

export const IKON_DOKUMEN: Record<JenisDokumen, LucideIcon> = {
  SK: Stamp,
  SURAT: Mail,
  PROKER: CalendarRange,
  LAPORAN: FileText,
  EVALUASI: ClipboardCheck,
  UNDANGAN: MailOpen,
  HADIR: UsersRound,
  MATERI: Presentation,
  FOTO: Images,
  NOTULA: NotebookPen,
  LAINNYA: File,
};
