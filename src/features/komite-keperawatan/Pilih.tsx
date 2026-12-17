"use client";

import type { ComponentProps } from "react";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/shadcn/select";
import { cn } from "@/lib/cn";

export type Opsi = { value: string; label: string };
export type GrupOpsi = { label?: string; opsi: Opsi[] };

export const opsiDari = (o: Record<string, string>): Opsi[] => Object.entries(o).map(([value, label]) => ({ value, label }));

/** Nilai pengganti "" di daftar pilihan: Select memakai "" untuk "belum memilih". */
const KOSONG = "kosong";

/** Select dengan pilihan pertama `kosong` = tidak memilih (""). `sorot`: pilihan yang terpasang ditandai (saringan). */
export function Pilih({
  kosong,
  value,
  grup,
  onChange,
  sorot = false,
  className,
  ...trigger
}: {
  kosong: string;
  value: string;
  grup: GrupOpsi[];
  onChange: (v: string) => void;
  sorot?: boolean;
} & Pick<ComponentProps<typeof SelectTrigger>, "id" | "className" | "aria-labelledby" | "aria-describedby" | "aria-invalid">) {
  return (
    <Select
      value={value || KOSONG}
      onValueChange={(v) => onChange(!v || v === KOSONG ? "" : String(v))}
      items={[{ value: KOSONG, label: kosong }, ...grup.flatMap((g) => g.opsi)]}
    >
      <SelectTrigger
        {...trigger}
        className={cn(
          "w-full min-w-0 bg-background pointer-coarse:data-[size=default]:h-11",
          sorot && value && "border-primary/50 bg-primary/5",
          className,
        )}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="start" className="max-h-80 w-auto max-w-[calc(100vw-1rem)]">
        <SelectGroup>
          <SelectItem value={KOSONG} className="pointer-coarse:py-2.5">
            {kosong}
          </SelectItem>
        </SelectGroup>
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
  );
}
