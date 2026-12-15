import Link from "next/link";
import { ArrowLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

export type LangkahJejak = {
  label: string;
  /** Kosong = langkah tanpa halaman sendiri (mis. "Belum terdaftar"). */
  href?: string;
  /** Nama pasien: dipotong bila tempatnya sempit (label lain selalu utuh). */
  pasien?: true;
};

const FOKUS = "rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring";

/**
 * Jejak halaman Form RM: tombol ← selalu ke langkah tepat di atasnya, dan
 * langkah pertama = menu samping yang aktif. `aksi` = tautan ke sisi lain
 * (mis. semua formulir pasien) yang bukan bagian dari jejak. Satu baris: nama
 * pasien di tengah jejak dipotong, halaman kini tidak pernah.
 */
export function JejakFormRm({ induk, kini, aksi }: { induk: readonly LangkahJejak[]; kini: string; aksi?: ReactNode }) {
  const atas = induk.findLast((l) => l.href);
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
      <nav aria-label="Jejak halaman" className="flex min-w-0 items-center gap-2.5">
        {atas?.href && (
          <Link
            href={atas.href}
            aria-label={`Kembali ke ${atas.label}`}
            title={`Kembali ke ${atas.label}`}
            className={`grid size-8 shrink-0 place-items-center border border-border bg-surface text-fg-muted shadow-xs transition-colors hover:bg-surface-2 hover:text-fg pointer-coarse:size-10 ${FOKUS}`}
          >
            <ArrowLeft className="size-4" aria-hidden />
          </Link>
        )}
        <ol className="flex min-w-0 items-center gap-x-1.5 text-fg-muted">
          {induk.map((l) => (
            <li key={l.label} title={l.label} className={`flex items-center gap-1.5 ${l.pasien ? "min-w-0" : "shrink-0"}`}>
              {l.href ? (
                <Link href={l.href} className={`truncate font-medium underline-offset-4 transition-colors hover:text-fg hover:underline ${FOKUS}`}>
                  {l.label}
                </Link>
              ) : (
                <span className="truncate">{l.label}</span>
              )}
              <ChevronRight className="size-3.5 shrink-0 text-fg-subtle" aria-hidden />
            </li>
          ))}
          <li aria-current="page" className="font-semibold text-fg">
            {kini}
          </li>
        </ol>
      </nav>
      {aksi}
    </div>
  );
}
