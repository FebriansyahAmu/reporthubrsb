import { Check, Circle, Clock, Minus, Square, Triangle, type LucideIcon } from "lucide-react";
import { BELUM_DINILAI, PRIORITAS, type StatusPeserta } from "@/server/modules/komite-keperawatan/komkep.pelatihan.constants";
import type { KunciPrioritas } from "./saring";

export const PATH_PELATIHAN = "/komite-keperawatan/pelatihan";
export const API_PELATIHAN = "/api/komite-keperawatan/pelatihan";

/**
 * Merah, kuning, dan hijau hanya dipakai prioritas; status memakai warna lain, supaya hijau tidak
 * berarti dua hal. Keduanya selalu beserta ikon dan tulisannya.
 */
export const TAMPILAN_PRIORITAS: Record<KunciPrioritas, { label: string; ikon: LucideIcon; tanda: string; lencana: string; sisi: string; terpilih: string }> = {
  TINGGI: {
    label: PRIORITAS.TINGGI,
    ikon: Triangle,
    tanda: "fill-current text-danger",
    lencana: "bg-danger-soft text-danger-ink",
    sisi: "bg-danger",
    terpilih: "aria-pressed:border-danger/50 aria-pressed:bg-danger-soft aria-pressed:text-danger-ink",
  },
  SEDANG: {
    label: PRIORITAS.SEDANG,
    ikon: Square,
    // Tepinya lebih gelap, supaya bentuknya tetap jelas di atas putih.
    tanda: "fill-kuning text-kuning-tepi",
    lencana: "bg-kuning-soft text-kuning-ink",
    sisi: "bg-kuning",
    terpilih: "aria-pressed:border-kuning aria-pressed:bg-kuning-soft aria-pressed:text-kuning-ink",
  },
  RENDAH: {
    label: PRIORITAS.RENDAH,
    ikon: Triangle,
    tanda: "rotate-180 fill-current text-success",
    lencana: "bg-success-soft text-success-ink",
    sisi: "bg-success",
    terpilih: "aria-pressed:border-success/50 aria-pressed:bg-success-soft aria-pressed:text-success-ink",
  },
  KOSONG: {
    label: BELUM_DINILAI,
    ikon: Minus,
    tanda: "text-muted-foreground",
    lencana: "bg-secondary text-muted-foreground",
    sisi: "bg-border-strong",
    terpilih: "aria-pressed:border-border-strong aria-pressed:bg-secondary aria-pressed:text-foreground",
  },
};

export const TAMPILAN_PESERTA: Record<StatusPeserta, { ikon: LucideIcon; lencana: string; terpilih: string }> = {
  BELUM: {
    ikon: Circle,
    lencana: "border-border-strong bg-background text-foreground",
    terpilih: "aria-pressed:border-foreground/45 aria-pressed:bg-muted",
  },
  DIJADWALKAN: {
    ikon: Clock,
    lencana: "border-transparent bg-brand-soft text-brand-soft-fg",
    terpilih: "aria-pressed:border-brand/50 aria-pressed:bg-brand-soft/60",
  },
  SUDAH: {
    ikon: Check,
    lencana: "border-transparent bg-teal-soft text-teal-ink",
    terpilih: "aria-pressed:border-teal/50 aria-pressed:bg-teal-soft/60",
  },
  TIDAK_BERSEDIA: {
    ikon: Minus,
    lencana: "border-transparent bg-secondary text-muted-foreground",
    terpilih: "aria-pressed:border-border-strong aria-pressed:bg-secondary",
  },
};

/** "3 orang" di dalam kalimat; nama bila hanya satu. */
export const sebutOrang = (nama: readonly string[]): string => (nama.length === 1 ? nama[0] : `${nama.length} orang`);
