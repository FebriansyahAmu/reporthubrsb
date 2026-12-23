"use client";

import { useId } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/shadcn/select";
import { PilihanSegmen } from "@/features/form-rm/daftar-pasien/PilihanSegmen";
import { bulanDari } from "@/features/laporan-rl32/periode";
import { MONTHS_ID } from "@/server/modules/rl41/rl41.constants";
import { batasRl311, bisaGeser, gantiModeRl311, geserRl311, TAHUN_AWAL, type ModeRl311, type PilihanRl311 } from "./periode";

type Opsi = { value: string; label: string };

export function PilihKecil({ label, value, items, onChange, className }: { label: string; value: string; items: Opsi[]; onChange: (v: string) => void; className?: string }) {
  return (
    <Select value={value} items={items} onValueChange={(v) => v != null && onChange(String(v))}>
      <SelectTrigger size="sm" aria-label={label} className={`bg-background pointer-coarse:data-[size=sm]:h-11 ${className ?? ""}`}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} className="max-h-72">
        {items.map((o) => (
          <SelectItem key={o.value} value={o.value} className="pointer-coarse:py-2.5">
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Tahunan (bawaan juknis RL 3.11) atau bulanan untuk memantau; tidak bisa memilih setelah bulan berjalan. */
export function PemilihPeriodeRl311({ nilai, onChange, hariIni }: { nilai: PilihanRl311; onChange: (p: PilihanRl311) => void; hariIni: string }) {
  const id = useId();
  const kini = bulanDari(hariIni);
  const tahunOps = Array.from({ length: kini.tahun - TAHUN_AWAL + 1 }, (_, i) => String(kini.tahun - i)).map((t) => ({ value: t, label: t }));
  const bulanOps = MONTHS_ID.slice(0, nilai.tahun === kini.tahun ? kini.bulan : 12).map((m, i) => ({ value: String(i + 1), label: m }));
  const satuan = nilai.mode === "tahun" ? "Tahun" : "Bulan";
  const panah = "pointer-coarse:size-11";

  return (
    <div role="group" aria-labelledby={`${id}-label`} className="flex min-w-0 flex-col gap-1.5">
      <span id={`${id}-label`} className="text-xs font-medium text-muted-foreground">
        Periode laporan
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <PilihanSegmen<ModeRl311>
          label="Jenis periode"
          itemClassName="pointer-coarse:h-11"
          value={nilai.mode}
          onChange={(m) => onChange(gantiModeRl311(nilai, m, hariIni))}
          items={[
            { value: "tahun", label: "Tahunan" },
            { value: "bulan", label: "Bulanan" },
          ]}
        />
        <div className="flex w-full items-center gap-1 sm:w-auto">
          <Button
            variant="outline"
            size="icon-sm"
            className={panah}
            aria-label={`${satuan} sebelumnya`}
            title={`${satuan} sebelumnya`}
            disabled={!bisaGeser(nilai, -1, hariIni)}
            onClick={() => onChange(geserRl311(nilai, -1, hariIni))}
          >
            <ChevronLeft aria-hidden />
          </Button>
          {nilai.mode === "bulan" && (
            <PilihKecil label="Bulan" value={String(nilai.bulan)} items={bulanOps} onChange={(v) => onChange({ ...nilai, bulan: Number(v) })} className="w-auto min-w-0 flex-1 sm:w-32 sm:flex-none" />
          )}
          <PilihKecil
            label="Tahun"
            value={String(nilai.tahun)}
            items={tahunOps}
            onChange={(v) => onChange(batasRl311({ ...nilai, tahun: Number(v) }, hariIni))}
            className="w-20 sm:w-22"
          />
          <Button
            variant="outline"
            size="icon-sm"
            className={panah}
            aria-label={`${satuan} berikutnya`}
            title={`${satuan} berikutnya`}
            disabled={!bisaGeser(nilai, 1, hariIni)}
            onClick={() => onChange(geserRl311(nilai, 1, hariIni))}
          >
            <ChevronRight aria-hidden />
          </Button>
        </div>
      </div>
    </div>
  );
}
