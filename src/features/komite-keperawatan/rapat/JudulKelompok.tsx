import type { ReactNode } from "react";

/** Kepala satu kelompok di daftar, dengan jumlah barisnya. */
export function JudulKelompok({ jumlah, children }: { jumlah: number; children: ReactNode }) {
  return (
    <h2 className="flex items-baseline gap-2 border-b bg-muted/60 px-4 py-1.5 text-[13px] font-semibold">
      {children}
      <span className="font-normal text-muted-foreground tabular-nums">{jumlah}</span>
    </h2>
  );
}
