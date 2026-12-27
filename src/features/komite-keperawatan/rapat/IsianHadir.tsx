"use client";

import { memo, useState } from "react";
import { ChevronDown, UserCheck } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/shadcn/toggle-group";
import { cn } from "@/lib/cn";
import { DAFTAR_KEHADIRAN, KEHADIRAN, type Kehadiran } from "@/server/modules/komite-keperawatan/komkep.rapat.constants";
import type { PesertaTampil } from "@/server/modules/komite-keperawatan/komkep.rapat.service";
import type { AksiHasil, KontrolHasil } from "./useHasil";

const SINGKAT: Record<Kehadiran, string> = { HADIR: "Hadir", IZIN: "Izin", TIDAK: "Tidak" };
const WARNA: Record<Kehadiran, string> = {
  HADIR: "aria-pressed:border-success/50 aria-pressed:bg-success-soft aria-pressed:text-success-ink",
  IZIN: "aria-pressed:border-warning/50 aria-pressed:bg-warning-soft aria-pressed:text-warning-ink",
  TIDAK: "aria-pressed:border-danger/50 aria-pressed:bg-danger-soft aria-pressed:text-danger-ink",
};

/** Menandai kehadiran selagi rapat berlangsung. Di layar sempit daftarnya bisa dilipat. */
export function IsianHadir({ h, peserta }: { h: KontrolHasil; peserta: PesertaTampil[] }) {
  const orang = new Map(peserta.map((p) => [p.id, p]));
  const { hadir } = h.nilai;
  const belum = hadir.filter((x) => !x.kehadiran).length;
  const [buka, setBuka] = useState(belum > 0);
  const jumlah = (k: Kehadiran) => hadir.filter((x) => x.kehadiran === k).length;
  return (
    <section data-uji="isian-hadir" className="flex min-h-0 flex-col overflow-hidden rounded-lg border">
      <div className="flex min-h-10 flex-wrap items-center gap-x-2 gap-y-1 border-b bg-muted px-3 py-1.5">
        <Button
          size="sm"
          variant="ghost"
          aria-expanded={buka}
          className="-ml-2 font-semibold @3xl:pointer-events-none @3xl:px-2 pointer-coarse:h-11"
          onClick={() => setBuka((b) => !b)}
        >
          Kehadiran
          <ChevronDown data-icon="inline-end" className={cn("transition-transform motion-reduce:transition-none @3xl:hidden", buka && "rotate-180")} aria-hidden />
        </Button>
        <span className="text-[13px] text-muted-foreground tabular-nums">
          {jumlah("HADIR")} dari {hadir.length} hadir
        </span>
        {belum > 0 && (
          <Button size="xs" variant="outline" className="ml-auto pointer-coarse:h-11 pointer-coarse:px-3" onClick={h.hadirkanSisanya}>
            <UserCheck data-icon="inline-start" aria-hidden />
            {belum === hadir.length ? "Semua hadir" : "Sisanya hadir"}
          </Button>
        )}
      </div>
      <div className={cn("min-h-0 overflow-y-auto overscroll-contain @3xl:block", !buka && "hidden")}>
        {hadir.length === 0 ? (
          <p className="px-3 py-6 text-center text-[13px] text-muted-foreground">Belum ada peserta. Tutup formulir ini, lalu pilih di bagian Peserta.</p>
        ) : (
          <ul className="divide-y">
            {hadir.map((x) => (
              <BarisHadir
                key={x.kunci}
                kunci={x.kunci}
                nama={orang.get(x.kunci)?.nama ?? "Peserta baru"}
                jabatan={orang.get(x.kunci)?.jabatan ?? ""}
                kehadiran={x.kehadiran}
                lain={h.berubahBaris[x.kunci]?.find((b) => b.bentrok)?.kini}
                aksi={h.aksi}
              />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

const BarisHadir = memo(function BarisHadir({
  kunci,
  nama,
  jabatan,
  kehadiran,
  lain,
  aksi,
}: {
  kunci: string;
  nama: string;
  jabatan: string;
  kehadiran: string;
  /** Orang lain menandainya berbeda. */
  lain?: string;
  aksi: AksiHasil;
}) {
  return (
    <li data-hadir={kunci} className="flex flex-wrap items-center gap-x-2 gap-y-1 px-3 py-1.5">
      <span className="min-w-28 flex-1">
        <span className="block text-[13px] leading-snug wrap-anywhere">{nama}</span>
        {jabatan && <span className="block text-xs text-muted-foreground">{jabatan}</span>}
      </span>
      <ToggleGroup
        size="sm"
        variant="outline"
        spacing={0}
        aria-label={`Kehadiran ${nama}`}
        value={kehadiran ? [kehadiran] : []}
        onValueChange={(v) => aksi.ubahHadir(kunci, v[0] ?? "")}
      >
        {DAFTAR_KEHADIRAN.map((k) => (
          <ToggleGroupItem key={k} value={k} aria-label={KEHADIRAN[k]} className={cn("bg-background text-xs font-normal aria-pressed:font-semibold pointer-coarse:h-11", WARNA[k])}>
            {SINGKAT[k]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {lain !== undefined && lain !== kehadiran && (
        <p className="basis-full text-[13px] text-warning-ink">Orang lain menandai: {lain ? KEHADIRAN[lain as Kehadiran].toLowerCase() : "belum ditandai"}.</p>
      )}
    </li>
  );
});
