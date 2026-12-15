"use client";

import { useMemo, useState } from "react";
import { ChevronRight, ClipboardList, TriangleAlert } from "lucide-react";
import { RINGKAS_DETAILS, TombolBukaSemua } from "./BuktiTindakan";
import { hariTanggal, pisahWaktuBukti, uraiRencana, type RencanaBukti } from "./bukti.constants";

/** Sampai sekian baris semua tanggal langsung terbuka; lebih dari itu hanya catatan terakhir. */
const BARIS_BUKA_SEMUA = 40;

/**
 * Rencana terapi SIMRS (hanya baca) per kunjungan ruang: teks bebas petugas
 * ditata per baris tanggal & jam tanpa mengubah isinya (`uraiRencana`).
 */
export function BuktiRencana({ rencana }: { rencana: readonly RencanaBukti[] }) {
  const data = useMemo(() => rencana.map((r) => ({ ...r, blok: uraiRencana(r.isi) })), [rencana]);
  const [buka, setBuka] = useState<Readonly<Record<string, boolean>>>({});
  const semua = data.flatMap((r, i) => r.blok.map((b, j) => ({ kunci: `${i}:${j}`, baris: b.baris.length, akhir: j === r.blok.length - 1 })));
  const ringkas = semua.reduce((n, b) => n + b.baris, 0) <= BARIS_BUKA_SEMUA;
  const terbuka = (kunci: string, akhir: boolean) => buka[kunci] ?? (ringkas || akhir);

  if (data.length === 0) {
    return (
      <p className="flex items-start gap-2 rounded-[var(--radius-md)] border border-warning/40 bg-warning-soft px-3 py-2.5 text-sm text-fg">
        <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
        <span>
          SIMRS belum mencatat rencana terapi untuk pendaftaran ini. Isi lewat rekam medis di SIMRS bila memang ada — bagian ini tidak
          menghalangi finalisasi.
        </span>
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {semua.length > 1 && (
        <div className="flex justify-end">
          <TombolBukaSemua
            semua={semua.every((b) => terbuka(b.kunci, b.akhir))}
            onUbah={(x) => setBuka(Object.fromEntries(semua.map((b) => [b.kunci, x])))}
            label="rencana terapi"
          />
        </div>
      )}
      {data.map((r, i) => {
        const w = pisahWaktuBukti(r.waktu);
        return (
          <section key={i} aria-labelledby={`bukti-rencana-${i}`} className="rounded-[var(--radius-md)] border border-border">
            <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border bg-surface-2/50 px-3 py-2.5">
              <ClipboardList className="size-4 shrink-0 text-brand" aria-hidden />
              <h3 id={`bukti-rencana-${i}`} className="text-sm font-semibold text-fg">
                {r.ruang || "Ruang tidak tercatat"}
              </h3>
              {w.ymd && (
                <p className="text-xs text-fg-muted">
                  Terakhir diubah {hariTanggal(w.ymd)} pukul {w.jam}
                  {r.oleh && ` oleh ${r.oleh}`}
                </p>
              )}
            </header>
            <div className="divide-y divide-border">
              {r.blok.map((b, j) => {
                const kunci = `${i}:${j}`;
                const isOpen = terbuka(kunci, j === r.blok.length - 1);
                return (
                  <details
                    key={j}
                    open={isOpen}
                    onToggle={(e) => {
                      const v = e.currentTarget.open;
                      if (v !== isOpen) setBuka((s) => ({ ...s, [kunci]: v }));
                    }}
                  >
                    <summary className={RINGKAS_DETAILS}>
                      <ChevronRight className="size-4 shrink-0 text-fg-subtle transition-transform motion-reduce:transition-none" aria-hidden />
                      <span className="font-medium">{b.judul || "Catatan"}</span>
                      <span className="text-xs tabular-nums text-fg-subtle">{b.baris.length} baris</span>
                    </summary>
                    <ul className="space-y-1 pb-3 pl-9 pr-3 text-sm leading-relaxed text-fg">
                      {b.baris.map((x, n) => (
                        <li key={n} className="max-w-prose [overflow-wrap:anywhere]">
                          {x.jam && <b className="mr-1.5 whitespace-nowrap font-semibold tabular-nums text-brand-soft-fg">{x.jam}</b>}
                          {x.teks}
                        </li>
                      ))}
                    </ul>
                  </details>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
