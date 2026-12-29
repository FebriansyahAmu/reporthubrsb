"use client";

import { useId, useState } from "react";
import { CalendarDays, ChevronDown } from "lucide-react";
import { id as localeId } from "react-day-picker/locale";
import { Button } from "@/components/shadcn/button";
import { Calendar } from "@/components/shadcn/calendar";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/shadcn/popover";
import { ToggleGroup, ToggleGroupItem } from "@/components/shadcn/toggle-group";
import { keTanggal, labelRentang } from "@/features/form-rm/daftar-pasien/saring";
import { TANGGAL_AWAL } from "@/features/laporan-rl32/periode";
import { cn } from "@/lib/cn";
import { addDays, toLocalDateInput } from "@/lib/format";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { TOMBOL_SEGMEN } from "./LokasiInput";
import { batasKlik, pintasanAktif, rentangTerakhir, susunRentang, type Rentang } from "./rentang";

/**
 * Rentang hari dinas: pintasan sekali klik, atau dua klik di kalender (urutan
 * bebas). Rentang baru berlaku setelah kedua tanggal dipilih; menutup kalender
 * lebih dulu membatalkannya.
 */
export function RentangDinas({
  value,
  pintasan,
  hariIni,
  maksHari,
  onChange,
}: {
  value: Rentang;
  /** Panjang rentang (hari) yang bisa dipilih sekali klik, berakhir hari ini. */
  pintasan: readonly number[];
  hariIni: string;
  maksHari: number;
  onChange: (r: Rentang) => void;
}) {
  const id = useId();
  const [buka, setBuka] = useState(false);
  /** Tanggal pertama yang sudah diklik, menunggu tanggal kedua. */
  const [pertama, setPertama] = useState<string | null>(null);
  // Rentang sebulan hampir selalu menyentuh dua bulan; di layar sempit cukup satu.
  const duaBulan = useMediaQuery("(min-width: 768px)");

  const aktif = pintasanAktif(value, pintasan, hariIni);
  const batas = batasKlik(pertama, TANGGAL_AWAL, hariIni, maksHari);
  const akhir = keTanggal(value.to);

  const gantiBuka = (o: boolean) => {
    setBuka(o);
    setPertama(null);
  };

  return (
    <div role="group" aria-labelledby={id} className="flex flex-wrap items-center gap-2">
      <span id={id} className="text-sm font-medium text-fg max-sm:w-full sm:w-24">
        Hari dinas
      </span>
      <ToggleGroup
        aria-labelledby={id}
        size="sm"
        spacing={0.5}
        value={aktif ? [String(aktif)] : []}
        onValueChange={(v) => {
          // Klik ulang pada pilihan aktif = daftar kosong → rentangnya tetap.
          if (v[0]) onChange(rentangTerakhir(Number(v[0]), hariIni));
        }}
        className="bg-muted p-0.5 max-sm:w-full"
      >
        {pintasan.map((h) => (
          <ToggleGroupItem key={h} value={String(h)} className={cn(TOMBOL_SEGMEN, "tabular-nums max-sm:flex-auto")}>
            {h} hari
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      <Popover open={buka} onOpenChange={gantiBuka}>
        <PopoverTrigger
          render={
            <Button
              variant="outline"
              size="sm"
              className={cn(
                "tabular-nums pointer-coarse:h-11 max-sm:flex-auto",
                !aktif && "border-teal/35 bg-teal-soft text-teal-ink hover:bg-teal-soft hover:text-teal-ink aria-expanded:bg-teal-soft aria-expanded:text-teal-ink",
              )}
            >
              <CalendarDays data-icon="inline-start" className={aktif ? "text-muted-foreground" : undefined} aria-hidden />
              <span className="sr-only">Pilih tanggal:</span>
              {labelRentang(value.from, value.to)}
              <ChevronDown data-icon="inline-end" className="text-muted-foreground max-sm:ml-auto" aria-hidden />
            </Button>
          }
        />
        <PopoverContent align="start" className="w-auto max-w-[calc(100vw-1rem)] gap-3 p-3">
          <PopoverTitle className="sr-only">Rentang hari dinas</PopoverTitle>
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
            {pertama
              ? `Mulai ${labelRentang(pertama, pertama)}. Pilih tanggal akhir, paling lama ${maksHari} hari.`
              : `Klik tanggal awal, lalu tanggal akhir. Paling lama ${maksHari} hari.`}
          </p>
        </PopoverContent>
      </Popover>
    </div>
  );
}
