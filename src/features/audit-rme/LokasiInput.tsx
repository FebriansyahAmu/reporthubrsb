"use client";

import { useId } from "react";
import { BedDouble, Building2, RotateCw, Siren, Stethoscope } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger } from "@/components/shadcn/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/shadcn/toggle-group";
import { cn } from "@/lib/cn";
import { JENIS_UTAMA, lewatTombol, namaLokasi, SEMUA, type GrupLokasi } from "./lokasi";

const UTAMA: Record<(typeof JENIS_UTAMA)[number], { label: string; ikon: typeof BedDouble; warna: string }> = {
  3: { label: "Rawat Inap", ikon: BedDouble, warna: "group-aria-pressed/toggle:text-teal" },
  2: { label: "IGD", ikon: Siren, warna: "group-aria-pressed/toggle:text-danger" },
  1: { label: "Rawat Jalan", ikon: Stethoscope, warna: "group-aria-pressed/toggle:text-brand" },
};

/** Tombol segmen di atas latar `bg-muted`: yang aktif tampak terangkat. */
export const TOMBOL_SEGMEN =
  "gap-1.5 text-muted-foreground hover:bg-transparent aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-xs pointer-coarse:h-10";
const TOMBOL = cn(TOMBOL_SEGMEN, "max-sm:flex-auto max-sm:px-2");

/**
 * Lokasi input: Semua / Rawat Inap / IGD / Rawat Jalan sekali klik, lokasi lain
 * lewat dropdown. Keduanya satu pilihan yang sama — memilih di satu tempat
 * melepas yang lain.
 */
export function LokasiInput({
  value,
  grup,
  gagal,
  onMuatUlang,
  onChange,
}: {
  /** Kode lokasi (`kodeLokasi`). */
  value: string;
  /** Isi dropdown; null selama dimuat. */
  grup: GrupLokasi[] | null;
  gagal: boolean;
  onMuatUlang: () => void;
  onChange: (kode: string) => void;
}) {
  const id = useId();
  const tombol = lewatTombol(value);

  return (
    <div role="group" aria-labelledby={id} className="flex flex-wrap items-center gap-2">
      <span id={id} className="text-sm font-medium text-fg max-sm:w-full sm:w-24">
        Lokasi input
      </span>
      <ToggleGroup
        aria-labelledby={id}
        size="sm"
        spacing={0.5}
        value={tombol ? [value] : []}
        onValueChange={(v) => {
          // Klik ulang pada pilihan aktif = daftar kosong → tetap di pilihan itu.
          if (v[0]) onChange(String(v[0]));
        }}
        className="bg-muted p-0.5 max-sm:w-full"
      >
        <ToggleGroupItem value={SEMUA} className={TOMBOL}>
          Semua
        </ToggleGroupItem>
        {JENIS_UTAMA.map((j) => {
          const { label, ikon: Ikon, warna } = UTAMA[j];
          return (
            <ToggleGroupItem key={j} value={`j:${j}`} className={TOMBOL}>
              {/* Layar sempit: tanpa ikon supaya keempat tombol tetap sebaris. */}
              <Ikon className={cn(warna, "max-sm:hidden")} aria-hidden />
              {label}
            </ToggleGroupItem>
          );
        })}
      </ToggleGroup>

      {gagal ? (
        <Button variant="outline" size="sm" className="pointer-coarse:h-11" onClick={onMuatUlang}>
          <RotateCw data-icon="inline-start" aria-hidden />
          Muat ulang daftar ruangan
        </Button>
      ) : (
        <Select value={tombol ? null : value} disabled={!grup} onValueChange={(v) => v && onChange(String(v))}>
          <SelectTrigger
            size="sm"
            aria-label={tombol ? "Pilih ruangan lain" : `Ruangan: ${namaLokasi(value, grup ?? [])}`}
            className={cn(
              "max-w-72 min-w-0 text-[0.8rem] pointer-coarse:data-[size=sm]:h-11",
              tombol ? "bg-background text-muted-foreground" : "border-teal/35 bg-teal-soft font-medium text-teal-ink",
            )}
          >
            <Building2 className="size-3.5" aria-hidden />
            <span className="min-w-0 truncate">{tombol ? "Ruangan lain" : namaLokasi(value, grup ?? [])}</span>
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false} align="start" className="max-h-80 w-auto max-w-[calc(100vw-1rem)] min-w-60">
            {(grup ?? []).map((g) => (
              <SelectGroup key={g.label}>
                <SelectLabel>{g.label}</SelectLabel>
                {g.opsi.map((o) => (
                  <SelectItem key={o.value} value={o.value} className="pointer-coarse:py-2.5">
                    {o.label}
                    {!!o.petugas && <span className="ml-auto pl-3 text-xs text-muted-foreground tabular-nums">{o.petugas} petugas</span>}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}
