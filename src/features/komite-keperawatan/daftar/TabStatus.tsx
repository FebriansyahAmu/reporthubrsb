"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { Badge } from "@/components/shadcn/badge";
import { TabsList, TabsTrigger } from "@/components/shadcn/tabs";
import { cn } from "@/lib/cn";
import { STATUS_KREDENSIAL, type StatusKredensial } from "@/server/modules/komite-keperawatan/komkep.constants";
import { statusTampil, TAMPILAN_STATUS } from "../tampilan";
import type { HasilSaring } from "./saring";

export const SEMUA = "SEMUA";
export type PilihanStatus = StatusKredensial | typeof SEMUA;

/** Garis bawah tab terpilih, sewarna statusnya. */
const GARIS: Record<PilihanStatus, string> = {
  SEMUA: "var(--foreground)",
  AKTIF: "var(--success)",
  SEGERA: "var(--warning)",
  PENGURUSAN: "var(--brand)",
  KEDALUWARSA: "var(--danger)",
  BELUM_ADA: "var(--danger)",
  TIDAK_BERLAKU: "var(--danger)",
  TIDAK_BERTUGAS: "var(--muted-foreground)",
};

/**
 * Status kredensialing sebagai tab: rekap sekaligus saringan. Jumlahnya mengikuti saringan
 * lain. Bila tidak muat, barisnya digeser dan tab terpilih selalu dibawa ke dalam pandangan.
 */
export function TabStatus({ value, jumlah }: { value: PilihanStatus; jumlah: HasilSaring["jumlah"] }) {
  const baris = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const wadah = baris.current;
    const tab = wadah?.querySelector<HTMLElement>('[aria-selected="true"]');
    // Digeser dengan scrollTo, bukan scrollIntoView, supaya halamannya tidak ikut bergeser.
    if (wadah && tab) wadah.scrollTo({ left: tab.offsetLeft - (wadah.clientWidth - tab.offsetWidth) / 2 });
  }, [value]);

  return (
    <div className="border-b px-1">
      <TabsList
        ref={baris}
        variant="line"
        aria-label="Status kredensialing"
        className="gulir-pudar relative w-full justify-start gap-0 overflow-x-auto p-0 group-data-horizontal/tabs:h-auto"
      >
        {([SEMUA, ...statusTampil(jumlah, value)] as const).map((s) => {
          const n = jumlah[s];
          return (
            <TabsTrigger
              key={s}
              value={s}
              data-status={s}
              style={{ "--garis": GARIS[s] } as CSSProperties}
              className={cn(
                "h-10 flex-none gap-1.5 rounded-lg px-2.5 text-[13px] text-muted-foreground pointer-coarse:h-11",
                "focus-visible:ring-inset group-data-horizontal/tabs:after:inset-x-2.5 group-data-horizontal/tabs:after:bottom-0 group-data-horizontal/tabs:after:h-0 after:border-b-2 after:border-(--garis)",
              )}
            >
              {s === SEMUA ? "Semua" : STATUS_KREDENSIAL[s].label}
              <Badge
                variant={n === 0 || s === SEMUA || s === "TIDAK_BERTUGAS" ? "secondary" : TAMPILAN_STATUS[s].lencana}
                className={cn("min-w-5 px-1.5 tabular-nums", n === 0 && "text-muted-foreground")}
              >
                {n}
              </Badge>
            </TabsTrigger>
          );
        })}
      </TabsList>
    </div>
  );
}
