import { CalendarClock, CalendarX2, CircleAlert, CircleCheck, CircleCheckBig, Hourglass, NotebookPen, type LucideIcon } from "lucide-react";
import type { KeadaanRapat, KeadaanTindak } from "@/server/modules/komite-keperawatan/komkep.rapat.constants";

export const PATH_RAPAT = "/komite-keperawatan/rapat";
export const API_RAPAT = "/api/komite-keperawatan/rapat";

type Lencana = "success" | "info" | "warning" | "danger" | "secondary";

/** Ikon dan lencana tiap keadaan. Warna selalu ditemani ikon dan teks. */
export const TAMPILAN_RAPAT: Record<KeadaanRapat, { ikon: LucideIcon; lencana: Lencana }> = {
  PERLU_HASIL: { ikon: NotebookPen, lencana: "warning" },
  TERJADWAL: { ikon: CalendarClock, lencana: "info" },
  SELESAI: { ikon: CircleCheck, lencana: "success" },
  DIBATALKAN: { ikon: CalendarX2, lencana: "secondary" },
};
export const TAMPILAN_TINDAK: Record<KeadaanTindak, { ikon: LucideIcon; lencana: Lencana }> = {
  SELESAI: { ikon: CircleCheckBig, lencana: "success" },
  TERLAMBAT: { ikon: CircleAlert, lencana: "danger" },
  BERJALAN: { ikon: Hourglass, lencana: "info" },
};

const fmt = (opsi: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat("id-ID", { timeZone: "UTC", ...opsi });
  return (iso: string): string => f.format(new Date(`${iso}T00:00:00Z`));
};
/** "2026-12-10" → "Kam". */
export const hariSingkat = fmt({ weekday: "short" });
/** "2026-12-10" → "Kamis, 10 Desember 2026". */
export const tanggalBerhari = fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" });
/** "2026-12-10" → "Kam, 10 Des". */
export const tanggalBerhariPendek = fmt({ weekday: "short", day: "numeric", month: "short" });
export const hariMinggu = (iso: string): boolean => new Date(`${iso}T00:00:00Z`).getUTCDay() === 0;
