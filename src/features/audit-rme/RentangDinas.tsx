"use client";

import { useId } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/shadcn/toggle-group";
import { cn } from "@/lib/cn";
import { KalenderRentang } from "./KalenderRentang";
import { TOMBOL_SEGMEN } from "./LokasiInput";
import { pintasanAktif, rentangTerakhir, type Rentang } from "./rentang";

/** Rentang hari dinas: pintasan sekali klik, atau dua klik di kalender. */
export function RentangDinas({
  value,
  pintasan,
  hariIni,
  maksHari,
  onChange,
}: {
  value: Rentang;
  /** Panjang rentang (hari) yang bisa dipilih sekali klik, berakhir hari ini. */
  pintasan: readonly number[];
  hariIni: string;
  maksHari: number;
  onChange: (r: Rentang) => void;
}) {
  const id = useId();
  const aktif = pintasanAktif(value, pintasan, hariIni);

  return (
    <div role="group" aria-labelledby={id} className="flex flex-wrap items-center gap-2">
      <span id={id} className="text-sm font-medium text-fg max-sm:w-full sm:w-24">
        Hari dinas
      </span>
      <ToggleGroup
        aria-labelledby={id}
        size="sm"
        spacing={0.5}
        value={aktif ? [String(aktif)] : []}
        onValueChange={(v) => {
          // Klik ulang pada pilihan aktif = daftar kosong → rentangnya tetap.
          if (v[0]) onChange(rentangTerakhir(Number(v[0]), hariIni));
        }}
        className="bg-muted p-0.5 max-sm:w-full"
      >
        {pintasan.map((h) => (
          <ToggleGroupItem key={h} value={String(h)} className={cn(TOMBOL_SEGMEN, "tabular-nums max-sm:flex-auto")}>
            {h} hari
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <KalenderRentang value={value} judul="Rentang hari dinas" hariIni={hariIni} maksHari={maksHari} sorot={!aktif} onChange={onChange} />
    </div>
  );
}
