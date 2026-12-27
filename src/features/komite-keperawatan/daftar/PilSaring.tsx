"use client";

import { X } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { ButtonGroup } from "@/components/shadcn/button-group";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger } from "@/components/shadcn/select";
import { cn } from "@/lib/cn";
import type { GrupOpsi } from "../Pilih";

/** Warna tombol saringan yang terpasang. */
const TERPASANG = "border-teal/35 bg-teal-soft text-teal-ink hover:bg-teal-soft hover:text-teal-ink aria-expanded:bg-teal-soft aria-expanded:text-teal-ink";

export const gayaPil = (terpasang: boolean) =>
  cn("max-w-72 gap-1.5 bg-background text-[0.8rem] font-normal pointer-coarse:h-11", terpasang ? TERPASANG : "border-input text-foreground hover:bg-muted");

/** Isi tombol saringan: namanya, lalu nilai yang terpasang. */
export function IsiPil({ label, nilai }: { label: string; nilai: string }) {
  return (
    <>
      {label}
      {nilai && (
        <>
          <span className="h-3.5 w-px shrink-0 bg-teal/35" aria-hidden />
          <span className="min-w-0 truncate font-medium tabular-nums">{nilai}</span>
        </>
      )}
    </>
  );
}

/** Tombol saringan yang, bila terpasang, bergandeng dengan tombol untuk melepasnya. */
export function GrupPil({
  label,
  terpasang,
  onLepas,
  children,
}: {
  label: string;
  terpasang: boolean;
  onLepas: () => void;
  children: React.ReactNode;
}) {
  return (
    <ButtonGroup aria-label={`Saringan ${label}`} className="max-w-full">
      {children}
      {terpasang && (
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={`Lepas saringan ${label}`}
          className={cn(TERPASANG, "pointer-coarse:size-11")}
          onClick={(e) => {
            // Tombol ini segera hilang: fokus kembali ke tombol saringannya.
            e.currentTarget.parentElement?.querySelector("button")?.focus();
            onLepas();
          }}
        >
          <X className="size-3.5" aria-hidden />
        </Button>
      )}
    </ButtonGroup>
  );
}

/** Nilai pengganti "" di daftar pilihan: Select memakai "" untuk "belum memilih". */
const KOSONG = "kosong";

/** Satu saringan bernilai tunggal. `kosong` = pilihan untuk tidak menyaring. */
export function PilSaring({
  label,
  kosong,
  value,
  grup,
  onChange,
}: {
  label: string;
  kosong: string;
  value: string;
  grup: GrupOpsi[];
  onChange: (v: string) => void;
}) {
  const nilai = grup.flatMap((g) => g.opsi).find((o) => o.value === value)?.label ?? "";
  return (
    <GrupPil label={label} terpasang={nilai !== ""} onLepas={() => onChange("")}>
      <Select value={value || KOSONG} onValueChange={(v) => onChange(!v || v === KOSONG ? "" : String(v))}>
        <SelectTrigger
          size="sm"
          aria-label={`${label}: ${nilai || kosong}`}
          className={cn(gayaPil(nilai !== ""), "min-w-0 pointer-coarse:data-[size=sm]:h-11")}
        >
          <IsiPil label={label} nilai={nilai} />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false} align="start" className="tema-netral max-h-80 w-auto max-w-[calc(100vw-1rem)] min-w-44">
          <SelectGroup>
            <SelectItem value={KOSONG} className="pointer-coarse:py-2.5">
              {kosong}
            </SelectItem>
          </SelectGroup>
          <SelectSeparator />
          {grup.map((g, i) => (
            <SelectGroup key={g.label ?? i}>
              {g.label && <SelectLabel>{g.label}</SelectLabel>}
              {g.opsi.map((o) => (
                <SelectItem key={o.value} value={o.value} className="pointer-coarse:py-2.5">
                  {o.label}
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
    </GrupPil>
  );
}
