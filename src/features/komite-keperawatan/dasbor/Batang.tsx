import { cn } from "@/lib/cn";

/** Batang mendatar sederhana (satu nilai), dekoratif: angkanya selalu tertulis di sebelahnya. */
export function Batang({ nilai, maks, warna = "bg-primary", tebal = "h-2", className }: { nilai: number; maks: number; warna?: string; tebal?: string; className?: string }) {
  return (
    <div className={cn("w-full overflow-hidden rounded-full bg-muted", tebal, className)} aria-hidden>
      {nilai > 0 && <div className={cn("h-full rounded-full", warna)} style={{ width: `${(nilai / Math.max(1, maks)) * 100}%` }} />}
    </div>
  );
}
