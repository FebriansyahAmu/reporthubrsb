"use client";

import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { id as localeId } from "react-day-picker/locale";
import { Button } from "@/components/shadcn/button";
import { Calendar } from "@/components/shadcn/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/shadcn/popover";
import { keTanggal } from "@/features/form-rm/daftar-pasien/saring";
import { formatDate, toLocalDateInput } from "@/lib/format";

/** Satu tanggal ("YYYY-MM-DD") sampai hari ini. Bukan input date bawaan: urutan hari/bulannya ikut bahasa Windows. */
export function PilihTanggal({
  id,
  value,
  hariIni,
  onChange,
  labelId,
  galatId,
}: {
  id: string;
  value: string;
  hariIni: string;
  onChange: (ymd: string) => void;
  labelId: string;
  /** Id pesan galat bila tanggalnya salah. */
  galatId?: string;
}) {
  const [buka, setBuka] = useState(false);
  return (
    <Popover open={buka} onOpenChange={setBuka}>
      <PopoverTrigger
        render={
          <Button
            id={id}
            variant="outline"
            aria-labelledby={`${labelId} ${id}`}
            aria-invalid={galatId ? true : undefined}
            aria-describedby={galatId}
            className="w-full justify-between border-input font-normal tabular-nums pointer-coarse:h-10"
          />
        }
      >
        {formatDate(keTanggal(value))}
        <CalendarDays className="text-muted-foreground" aria-hidden />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto">
        <Calendar
          mode="single"
          required
          locale={localeId}
          className="p-0 [--cell-size:--spacing(9)]"
          defaultMonth={keTanggal(value)}
          today={keTanggal(hariIni)}
          disabled={{ after: keTanggal(hariIni) }}
          selected={keTanggal(value)}
          onSelect={(d: Date) => {
            onChange(toLocalDateInput(d));
            setBuka(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
