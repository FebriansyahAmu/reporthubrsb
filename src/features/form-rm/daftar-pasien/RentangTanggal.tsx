"use client";

import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { id as localeId } from "react-day-picker/locale";
import { Button } from "@/components/shadcn/button";
import { Calendar } from "@/components/shadcn/calendar";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/shadcn/popover";
import { toLocalDateInput } from "@/lib/format";
import { keTanggal, labelRentang, PINTASAN, pintasanCocok, rentangPintasan } from "./saring";

/**
 * Pemilih rentang tanggal masuk: pintasan sekali klik, atau dua klik di kalender
 * (tanggal awal lalu akhir, urutan bebas). Rentang baru berlaku setelah lengkap.
 */
export function RentangTanggal({
  dari,
  sampai,
  hariIni,
  onChange,
  className,
}: {
  dari: string;
  sampai: string;
  hariIni: string;
  onChange: (dari: string, sampai: string) => void;
  className?: string;
}) {
  const [buka, setBuka] = useState(false);
  /** Tanggal pertama yang sudah diklik, menunggu tanggal kedua. */
  const [pertama, setPertama] = useState<string | null>(null);
  const aktif = pintasanCocok(dari, sampai, hariIni);

  const terapkan = (a: string, b: string) => {
    setPertama(null);
    setBuka(false);
    if (a <= b) onChange(a, b);
    else onChange(b, a);
  };

  return (
    <Popover
      open={buka}
      onOpenChange={(o) => {
        setBuka(o);
        setPertama(null);
      }}
    >
      <PopoverTrigger
        render={
          <Button variant="outline" className={className}>
            <CalendarDays className="text-muted-foreground" aria-hidden />
            <span className="sr-only">Tanggal masuk:</span>
            <span className="truncate tabular-nums">{labelRentang(dari, sampai)}</span>
          </Button>
        }
      />
      <PopoverContent align="start" className="w-auto max-w-[calc(100vw-1rem)] gap-3 p-3">
        <PopoverTitle className="text-sm">Tanggal masuk</PopoverTitle>
        <div className="flex flex-wrap gap-1.5">
          {PINTASAN.map((p) => (
            <Button
              key={p.label}
              size="sm"
              variant={aktif === p ? "default" : "outline"}
              aria-pressed={aktif === p}
              onClick={() => {
                const r = rentangPintasan(p, hariIni);
                terapkan(r.dari, r.sampai);
              }}
            >
              {p.label}
            </Button>
          ))}
        </div>
        <Calendar
          mode="range"
          locale={localeId}
          className="mx-auto p-0 [--cell-size:--spacing(9)]"
          defaultMonth={keTanggal(sampai)}
          today={keTanggal(hariIni)}
          disabled={{ after: keTanggal(hariIni) }}
          selected={
            pertama ? { from: keTanggal(pertama), to: undefined } : { from: keTanggal(dari), to: keTanggal(sampai) }
          }
          onSelect={(_, hari) => {
            const iso = toLocalDateInput(hari);
            if (pertama) terapkan(pertama, iso);
            else setPertama(iso);
          }}
        />
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {pertama ? `Mulai ${labelRentang(pertama, pertama)}. Pilih tanggal akhir.` : "Klik tanggal awal, lalu tanggal akhir."}
        </p>
      </PopoverContent>
    </Popover>
  );
}
