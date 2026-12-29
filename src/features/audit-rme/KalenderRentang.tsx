"use client";

import { useState } from "react";
import { CalendarDays, ChevronDown } from "lucide-react";
import { id as localeId } from "react-day-picker/locale";
import { Button } from "@/components/shadcn/button";
import { Calendar } from "@/components/shadcn/calendar";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/shadcn/popover";
import { keTanggal, labelRentang } from "@/features/form-rm/daftar-pasien/saring";
import { TANGGAL_AWAL } from "@/features/laporan-rl32/periode";
import { cn } from "@/lib/cn";
import { addDays, toLocalDateInput } from "@/lib/format";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { batasKlik, susunRentang, type Rentang } from "./rentang";

/**
 * Tombol rentang tanggal yang membuka kalender: dua klik, urutan bebas. Rentang baru berlaku
 * setelah kedua tanggal dipilih; menutup kalender lebih dulu membatalkannya.
 */
export function KalenderRentang({
  value,
  judul,
  hariIni,
  maksHari,
  sorot,
  className,
  onChange,
}: {
  value: Rentang;
  /** Nama kalender untuk pembaca layar, mis. "Rentang hari dinas". */
  judul: string;
  hariIni: string;
  maksHari: number;
  /** Tandai tombolnya: rentang ini dipilih sendiri, bukan dari pintasan. */
  sorot: boolean;
  /** Untuk kotak kalendernya, yang dirender di luar halaman (mis. `tema-netral`). */
  className?: string;
  onChange: (r: Rentang) => void;
}) {
  const [buka, setBuka] = useState(false);
  /** Tanggal pertama yang sudah diklik, menunggu tanggal kedua. */
  const [pertama, setPertama] = useState<string | null>(null);
  // Rentang sebulan hampir selalu menyentuh dua bulan; di layar sempit cukup satu.
  const duaBulan = useMediaQuery("(min-width: 768px)");

  const batas = batasKlik(pertama, TANGGAL_AWAL, hariIni, maksHari);
  const akhir = keTanggal(value.to);

  const gantiBuka = (o: boolean) => {
    setBuka(o);
    setPertama(null);
  };

  return (
    <Popover open={buka} onOpenChange={gantiBuka}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className={cn(
              "tabular-nums pointer-coarse:h-11 max-sm:flex-auto",
              sorot && "border-teal/35 bg-teal-soft text-teal-ink hover:bg-teal-soft hover:text-teal-ink aria-expanded:bg-teal-soft aria-expanded:text-teal-ink",
            )}
          >
            <CalendarDays data-icon="inline-start" className={sorot ? undefined : "text-muted-foreground"} aria-hidden />
            <span className="sr-only">Pilih tanggal:</span>
            {labelRentang(value.from, value.to)}
            <ChevronDown data-icon="inline-end" className="text-muted-foreground max-sm:ml-auto" aria-hidden />
          </Button>
        }
      />
      <PopoverContent align="start" className={cn("w-auto max-w-[calc(100vw-1rem)] gap-3 p-3", className)}>
        <PopoverTitle className="sr-only">{judul}</PopoverTitle>
        <Calendar
          mode="range"
          locale={localeId}
          captionLayout="dropdown"
          showOutsideDays={false}
          numberOfMonths={duaBulan ? 2 : 1}
          className="mx-auto p-0 [--cell-size:--spacing(9)]"
          startMonth={keTanggal(TANGGAL_AWAL)}
          endMonth={keTanggal(hariIni)}
          defaultMonth={duaBulan ? addDays(new Date(akhir.getFullYear(), akhir.getMonth(), 1), -1) : akhir}
          today={keTanggal(hariIni)}
          disabled={[{ before: keTanggal(batas.min) }, { after: keTanggal(batas.maks) }]}
          selected={pertama ? { from: keTanggal(pertama), to: undefined } : { from: keTanggal(value.from), to: akhir }}
          onSelect={(_, hari) => {
            const iso = toLocalDateInput(hari);
            if (!pertama) return setPertama(iso);
            onChange(susunRentang(pertama, iso));
            gantiBuka(false);
          }}
        />
        {/* `w-0 min-w-full`: lebar mengikuti kalender, bukan teks — kalender tidak bergeser di antara dua klik. */}
        <p className="w-0 min-w-full border-t pt-2.5 text-xs text-muted-foreground" aria-live="polite">
          {pertama ? `Mulai ${labelRentang(pertama, pertama)}. Pilih tanggal akhir, paling lama ${maksHari} hari.` : `Klik tanggal awal, lalu tanggal akhir. Paling lama ${maksHari} hari.`}
        </p>
      </PopoverContent>
    </Popover>
  );
}
