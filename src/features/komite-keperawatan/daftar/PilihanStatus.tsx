"use client";

import { UsersRound } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/shadcn/toggle-group";
import { cn } from "@/lib/cn";
import { DAFTAR_STATUS, STATUS_KREDENSIAL, type StatusKredensial } from "@/server/modules/komite-keperawatan/komkep.constants";
import { TAMPILAN_STATUS } from "../tampilan";
import type { HasilSaring } from "./saring";

const SEMUA = "SEMUA";

/**
 * Status kredensialing sebagai saringan sekaligus rekap: tiap petak menyebut jumlah
 * orangnya menurut saringan lain. Wadah sempit → dua kolom, satu baris per petak.
 */
export function PilihanStatus({
  value,
  jumlah,
  onChange,
}: {
  value: StatusKredensial | "";
  jumlah: HasilSaring["jumlah"];
  onChange: (v: StatusKredensial | "") => void;
}) {
  const pilihan = [
    { nilai: SEMUA, label: "Semua", ikon: UsersRound, teks: "text-muted-foreground" } as const,
    ...DAFTAR_STATUS.map((s) => ({ nilai: s, label: STATUS_KREDENSIAL[s].label, ikon: TAMPILAN_STATUS[s].ikon, teks: TAMPILAN_STATUS[s].teks })),
  ];
  return (
    <ToggleGroup
      aria-label="Status kredensialing"
      value={[value || SEMUA]}
      onValueChange={(v) => {
        // Menekan petak yang sudah aktif tidak mengosongkan pilihan.
        const baru = v[0] as StatusKredensial | typeof SEMUA | undefined;
        if (baru) onChange(baru === SEMUA ? "" : baru);
      }}
      className="grid w-full grid-cols-2 items-stretch gap-2 @2xl:grid-cols-4 @5xl:grid-cols-7"
    >
      {pilihan.map(({ nilai, label, ikon: Ikon, teks }) => (
        <ToggleGroupItem
          key={nilai}
          value={nilai}
          data-status={nilai}
          className={cn(
            "h-auto min-h-9 w-full justify-start gap-2 bg-card px-2.5 py-1.5 text-left ring-1 ring-foreground/10 pointer-coarse:min-h-11",
            "@2xl:flex-col @2xl:items-start @2xl:gap-1.5 @2xl:py-2.5",
            "aria-pressed:bg-primary/5 aria-pressed:ring-2 aria-pressed:ring-primary focus-visible:ring-2 focus-visible:ring-ring",
            // Tujuh petak di dua kolom: yang terakhir sendirian, jadi selebar baris.
            "@max-2xl:last:col-span-2",
          )}
        >
          <span className="flex min-w-0 flex-1 items-center gap-1.5 text-[13px] leading-tight @5xl:gap-1 font-normal whitespace-normal text-muted-foreground group-aria-pressed/toggle:text-foreground">
            <Ikon className={cn("size-4 @5xl:size-3.5", teks)} aria-hidden />
            {label}
          </span>
          <span className={cn("text-base leading-none font-semibold tabular-nums @2xl:text-xl", jumlah[nilai] === 0 && "text-muted-foreground")}>
            {jumlah[nilai]}
          </span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
