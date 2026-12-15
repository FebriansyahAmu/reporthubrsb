"use client";

import { Label } from "@/components/ui/Field";
import { cn } from "@/lib/cn";

const ALASAN_MIN = 5;
const ALASAN_MAKS = 500;

/** Sama dengan syarat server (`aksiIsianSchema`). */
export const alasanCukup = (alasan: string): boolean => alasan.trim().length >= ALASAN_MIN;

/** Alasan wajib suatu aksi isian: pilihan umum (opsional) yang mengisi kotak teks, tetap bisa ditulis bebas. */
export function KolomAlasan({
  nilai,
  onUbah,
  pilihan,
  placeholder,
}: {
  nilai: string;
  onUbah: (alasan: string) => void;
  pilihan?: readonly string[];
  placeholder: string;
}) {
  return (
    <>
      {pilihan && (
        <div role="group" aria-label="Alasan umum" className="mb-3 flex flex-wrap gap-1.5">
          {pilihan.map((a) => (
            <button
              key={a}
              type="button"
              aria-pressed={nilai === a}
              onClick={() => onUbah(a)}
              className={cn(
                "inline-flex min-h-8 items-center rounded-full border px-3 text-[13px] font-medium transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring",
                nilai === a
                  ? "border-brand bg-brand-soft text-brand-soft-fg"
                  : "border-border bg-surface text-fg-muted hover:bg-surface-2 hover:text-fg",
              )}
            >
              {a}
            </button>
          ))}
        </div>
      )}
      <Label htmlFor="alasan-aksi">Alasan (wajib, tercatat di riwayat)</Label>
      <textarea
        id="alasan-aksi"
        rows={3}
        autoFocus
        maxLength={ALASAN_MAKS}
        value={nilai}
        onChange={(e) => onUbah(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-[var(--radius-md)] border border-border bg-surface px-3 py-2 text-sm text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
      />
      <div className="mt-1 flex justify-between text-[11px] text-fg-subtle">
        <span>{alasanCukup(nilai) ? "" : `Minimal ${ALASAN_MIN} karakter`}</span>
        <span className="tabular-nums">
          {nilai.length}/{ALASAN_MAKS}
        </span>
      </div>
    </>
  );
}
