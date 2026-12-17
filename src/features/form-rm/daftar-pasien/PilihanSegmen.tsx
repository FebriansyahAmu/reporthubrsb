"use client";

import type { ReactNode } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/shadcn/toggle-group";
import { cn } from "@/lib/cn";

/**
 * Pilihan tunggal berderet (selalu ada satu yang aktif) dari ToggleGroup shadcn.
 * Pilihan aktif ditandai latar putih + bayangan di atas alur, bukan warna saja
 * (`aria-pressed`).
 */
export function PilihanSegmen<T extends string>({
  label,
  value,
  onChange,
  items,
  className,
  itemClassName,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  items: { value: T; label: string; ikon?: ReactNode; jumlah?: number; hanyaIkon?: boolean }[];
  className?: string;
  /** Kelas tambahan tiap pilihan, mis. tinggi sentuh. */
  itemClassName?: string;
}) {
  return (
    <ToggleGroup
      aria-label={label}
      size="sm"
      spacing={0.5}
      value={[value]}
      onValueChange={(v) => {
        const baru = v[0] as T | undefined;
        if (baru !== undefined && baru !== value) onChange(baru);
      }}
      className={cn("max-w-full bg-muted p-0.5", className)}
    >
      {items.map((it) => (
        <ToggleGroupItem
          key={it.value}
          value={it.value}
          aria-label={it.hanyaIkon ? it.label : undefined}
          title={it.hanyaIkon ? it.label : undefined}
          className={cn(
            "flex-auto gap-1.5 px-2 text-muted-foreground hover:bg-transparent sm:flex-none sm:px-2.5 pointer-coarse:h-9",
            "aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-xs",
            it.hanyaIkon && "flex-none px-1.5 sm:px-1.5",
            itemClassName,
          )}
        >
          {it.ikon}
          {!it.hanyaIkon && it.label}
          {it.jumlah !== undefined && <span className="text-xs tabular-nums opacity-80">{it.jumlah}</span>}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
