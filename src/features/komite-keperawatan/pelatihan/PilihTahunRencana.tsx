"use client";

import type { ComponentProps } from "react";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/shadcn/select";
import { cn } from "@/lib/cn";
import { pilihanTahun } from "@/server/modules/komite-keperawatan/komkep.pelatihan.aturan";

/** Tahun yang terakhir dipakai di tab ini: menambah beberapa pelatihan berturut-turut biasanya untuk tahun yang sama. */
const ingatan: { tahun: number | null } = { tahun: null };
export const tahunAwal = (tahunIni: number): number => ingatan.tahun ?? tahunIni;
export const ingatTahun = (tahun: number): void => {
  ingatan.tahun = tahun;
};

const sebutan = (tahun: number, tahunIni: number) => (tahun === tahunIni ? `${tahun} (tahun ini)` : tahun === tahunIni + 1 ? `${tahun} (tahun depan)` : String(tahun));

/** Tahun rencana atau pelaksanaan. `sampaiKini`: yang sudah dilatih tidak mungkin bertahun depan. */
export function PilihTahunRencana({
  value,
  tahunIni,
  sampaiKini = false,
  onChange,
  className,
  ...trigger
}: {
  value: number;
  tahunIni: number;
  sampaiKini?: boolean;
  onChange: (tahun: number) => void;
} & Pick<ComponentProps<typeof SelectTrigger>, "id" | "className" | "aria-label" | "aria-labelledby" | "aria-describedby" | "aria-invalid">) {
  // Tahun lama yang sudah di luar pilihan tetap bisa dibaca.
  const tahun = [...new Set([...pilihanTahun(tahunIni).filter((t) => !sampaiKini || t <= tahunIni), value])].sort((a, b) => b - a);
  const opsi = tahun.map((t) => ({ value: String(t), label: sebutan(t, tahunIni) }));
  return (
    <Select value={String(value)} items={opsi} onValueChange={(v) => v && onChange(Number(v))}>
      <SelectTrigger {...trigger} className={cn("bg-background tabular-nums pointer-coarse:data-[size=default]:h-11", className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="start" className="tema-netral max-h-72 w-auto">
        <SelectGroup>
          {opsi.map((o) => (
            <SelectItem key={o.value} value={o.value} className="tabular-nums pointer-coarse:py-2.5">
              {o.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
