"use client";

import { useId } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { KalenderRentang } from "@/features/audit-rme/KalenderRentang";
import { PilihanSegmen } from "@/features/form-rm/daftar-pasien/PilihanSegmen";
import { PilihKecil } from "@/features/laporan-rl311/PemilihPeriodeRl311";
import {
  batasBulan,
  batasTriwulan,
  bulanDari,
  gantiMode,
  geserBulan,
  geserTriwulan,
  TAHUN_AWAL,
  type ModePeriode,
  type PilihanPeriode,
} from "@/features/laporan-rl32/periode";
import { RL32_MAKS_HARI } from "@/server/modules/rl32/rl32.constants";
import { ROMAWI_TRIWULAN, triwulanDari, type Triwulan } from "@/server/modules/rl32/rl32.periode";
import { MONTHS_ID } from "@/server/modules/rl41/rl41.constants";

const MODE: { value: ModePeriode; label: string }[] = [
  { value: "bulan", label: "Bulan" },
  { value: "triwulan", label: "Triwulan" },
  { value: "rentang", label: "Rentang tanggal" },
];
const TRIWULAN: readonly Triwulan[] = [1, 2, 3, 4];
const bulanPendek = (b: number) => MONTHS_ID[b - 1].slice(0, 3);

/** Bulan (bawaan), triwulan, atau rentang tanggal; tidak melewati hari ini. */
export function PeriodePpra({ nilai, onChange, hariIni }: { nilai: PilihanPeriode; onChange: (p: PilihanPeriode) => void; hariIni: string }) {
  const id = useId();
  const kini = bulanDari(hariIni);
  const kiniTw = { tahun: kini.tahun, tw: triwulanDari(kini.bulan) };
  const tahunOps = Array.from({ length: kini.tahun - TAHUN_AWAL + 1 }, (_, i) => String(kini.tahun - i)).map((t) => ({ value: t, label: t }));
  const { mode, bulan, triwulan, rentang } = nilai;

  const satuan =
    mode === "bulan"
      ? {
          nama: "Bulan",
          nilai: bulan.bulan,
          tahun: bulan.tahun,
          opsi: MONTHS_ID.slice(0, bulan.tahun === kini.tahun ? kini.bulan : 12).map((m, i) => ({ value: String(i + 1), label: m })),
          lebar: "sm:w-32",
          pilih: (n: number) => ({ ...nilai, bulan: { ...bulan, bulan: n } }),
          pilihTahun: (tahun: number) => ({ ...nilai, bulan: batasBulan({ ...bulan, tahun }, kini) }),
          geser: (n: number) => ({ ...nilai, bulan: batasBulan(geserBulan(bulan, n), kini) }),
        }
      : {
          nama: "Triwulan",
          nilai: triwulan.tw,
          tahun: triwulan.tahun,
          opsi: TRIWULAN.filter((tw) => triwulan.tahun < kiniTw.tahun || tw <= kiniTw.tw).map((tw) => ({
            value: String(tw),
            label: `${ROMAWI_TRIWULAN[tw - 1]} (${bulanPendek(tw * 3 - 2)}–${bulanPendek(tw * 3)})`,
          })),
          lebar: "sm:w-36",
          pilih: (n: number) => ({ ...nilai, triwulan: { ...triwulan, tw: n as Triwulan } }),
          pilihTahun: (tahun: number) => ({ ...nilai, triwulan: batasTriwulan({ ...triwulan, tahun }, kiniTw) }),
          geser: (n: number) => ({ ...nilai, triwulan: batasTriwulan(geserTriwulan(triwulan, n), kiniTw) }),
        };

  const panah = (n: 1 | -1) => {
    const baru = satuan.geser(n);
    const mentok = JSON.stringify(baru) === JSON.stringify(nilai);
    const nama = `${satuan.nama} ${n < 0 ? "sebelumnya" : "berikutnya"}`;
    const Ikon = n < 0 ? ChevronLeft : ChevronRight;
    return (
      <Button variant="outline" size="icon-sm" className="pointer-coarse:size-11" aria-label={nama} title={nama} disabled={mentok} onClick={() => onChange(baru)}>
        <Ikon aria-hidden />
      </Button>
    );
  };

  return (
    <div role="group" aria-labelledby={`${id}-label`} className="flex min-w-0 flex-col gap-1.5 max-sm:w-full">
      <span id={`${id}-label`} className="text-xs font-medium text-muted-foreground">
        Tanggal resep
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <PilihanSegmen<ModePeriode>
          label="Jenis periode"
          className="max-sm:w-full"
          itemClassName="pointer-coarse:h-11"
          value={mode}
          onChange={(m) => onChange(gantiMode(nilai, m, hariIni))}
          items={MODE}
        />
        {mode === "rentang" ? (
          <KalenderRentang
            value={rentang}
            judul="Rentang tanggal resep"
            hariIni={hariIni}
            maksHari={RL32_MAKS_HARI}
            sorot={false}
            className="tema-netral"
            onChange={(r) => onChange({ ...nilai, rentang: r })}
          />
        ) : (
          <div className="flex w-full items-center gap-1 sm:w-auto">
            {panah(-1)}
            <PilihKecil label={satuan.nama} value={String(satuan.nilai)} items={satuan.opsi} onChange={(v) => onChange(satuan.pilih(Number(v)))} className={`min-w-0 flex-1 sm:flex-none ${satuan.lebar}`} />
            <PilihKecil label="Tahun" value={String(satuan.tahun)} items={tahunOps} onChange={(v) => onChange(satuan.pilihTahun(Number(v)))} className="w-20 sm:w-22" />
            {panah(1)}
          </div>
        )}
      </div>
    </div>
  );
}
