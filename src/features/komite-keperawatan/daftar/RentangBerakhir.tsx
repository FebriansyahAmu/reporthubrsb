"use client";

import { useState } from "react";
import { CalendarDays, ChevronDown } from "lucide-react";
import { id as localeId } from "react-day-picker/locale";
import { Button } from "@/components/shadcn/button";
import { Calendar } from "@/components/shadcn/calendar";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/shadcn/popover";
import { cn } from "@/lib/cn";
import { toLocalDateInput } from "@/lib/format";
import { tanggalPendek } from "../tampilan";
import { GrupPil, gayaPil, IsiPil } from "./PilSaring";
import { pintasanBerakhir } from "./saring";

const keTanggal = (iso: string) => new Date(`${iso}T00:00:00`);

/** Saringan tanggal berakhirnya SIP: pintasan sekali klik, atau dua klik di kalender. */
export function RentangBerakhir({
  dari,
  sampai,
  hariIni,
  tahun,
  onChange,
}: {
  dari: string;
  sampai: string;
  hariIni: string;
  /** Tahun berakhir yang ada di data, urut. */
  tahun: string[];
  onChange: (dari: string, sampai: string) => void;
}) {
  const [buka, setBuka] = useState(false);
  const [kalender, setKalender] = useState(false);
  /** Tanggal pertama yang sudah diklik, menunggu tanggal kedua. */
  const [pertama, setPertama] = useState<string | null>(null);

  const pintasan = pintasanBerakhir(hariIni, tahun);
  const aktif = pintasan.find((p) => p.dari === dari && p.sampai === sampai);
  const tersaring = dari !== "" || sampai !== "";
  const nilai = !tersaring
    ? ""
    : (aktif?.label ?? [dari && tanggalPendek(dari), sampai && tanggalPendek(sampai)].map((t) => t || "…").join(" – "));

  const tutup = () => {
    setBuka(false);
    setPertama(null);
    setKalender(false);
  };
  const terapkan = (a: string, b: string) => {
    onChange(a, b);
    tutup();
  };

  return (
    <GrupPil label="SIP berakhir" terpasang={tersaring} onLepas={() => onChange("", "")}>
      <Popover open={buka} onOpenChange={(o) => (o ? setBuka(true) : tutup())}>
        <PopoverTrigger
          render={
            <Button variant="outline" size="sm" aria-label={`SIP berakhir: ${nilai || "Kapan saja"}`} className={cn(gayaPil(tersaring), "min-w-0 shrink pr-2")}>
              <IsiPil label="SIP berakhir" nilai={nilai} />
              <ChevronDown className="size-4! text-muted-foreground" aria-hidden />
            </Button>
          }
        />
        <PopoverContent align="start" className="tema-netral w-auto max-w-[min(21rem,calc(100vw-1rem))] gap-3 p-3">
          <PopoverTitle>SIP berakhir</PopoverTitle>
          <div className="flex flex-wrap gap-1.5">
            {[{ label: "Kapan saja", dari: "", sampai: "" }, ...pintasan].map((p) => {
              const dipilih = p.dari === dari && p.sampai === sampai;
              return (
                <Button
                  key={p.label}
                  size="sm"
                  variant={dipilih ? "default" : "outline"}
                  aria-pressed={dipilih}
                  className="tabular-nums pointer-coarse:h-11"
                  onClick={() => terapkan(p.dari, p.sampai)}
                >
                  {p.label}
                </Button>
              );
            })}
          </div>
          {kalender ? (
            <div className="space-y-2 border-t pt-3">
              <Calendar
                mode="range"
                locale={localeId}
                captionLayout="dropdown"
                className="mx-auto p-0 [--cell-size:--spacing(9)]"
                startMonth={keTanggal(`${tahun[0] ?? hariIni.slice(0, 4)}-01-01`)}
                endMonth={keTanggal(`${tahun.at(-1) ?? hariIni.slice(0, 4)}-12-01`)}
                defaultMonth={keTanggal(dari || hariIni)}
                today={keTanggal(hariIni)}
                selected={
                  pertama
                    ? { from: keTanggal(pertama), to: undefined }
                    : { from: dari ? keTanggal(dari) : undefined, to: sampai ? keTanggal(sampai) : undefined }
                }
                onSelect={(_, hari) => {
                  const iso = toLocalDateInput(hari);
                  if (!pertama) setPertama(iso);
                  else if (pertama <= iso) terapkan(pertama, iso);
                  else terapkan(iso, pertama);
                }}
              />
              <p className="text-xs text-muted-foreground" aria-live="polite">
                {pertama ? `Mulai ${tanggalPendek(pertama)}. Pilih tanggal akhir.` : "Klik tanggal awal, lalu tanggal akhir."}
              </p>
            </div>
          ) : (
            <Button variant="ghost" size="sm" className="self-start text-muted-foreground pointer-coarse:h-11" onClick={() => setKalender(true)}>
              <CalendarDays data-icon="inline-start" aria-hidden />
              Pilih tanggal sendiri
            </Button>
          )}
        </PopoverContent>
      </Popover>
    </GrupPil>
  );
}
