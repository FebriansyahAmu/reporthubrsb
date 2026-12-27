"use client";

import { Button } from "@/components/shadcn/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/shadcn/toggle-group";
import { BULAN_SINGKAT, keTeksBulan, NAMA_BULAN, SEMUA_BULAN, uraiBulan } from "@/server/modules/komite-keperawatan/komkep.proker.aturan";
import { Kolom, type DasarKolom } from "../isian/Kolom";

/** Dua belas tombol bulan; nilainya teks "1,4,7". `terkunci` = bulan yang sudah berisi catatan. */
export function KolomBulan<T extends Record<string, string>>({ terkunci = [], ...kolom }: DasarKolom<T> & { terkunci?: readonly number[] }) {
  const { f, kolom: k } = kolom;
  const pilihan = uraiBulan(f.nilai[k]) ?? [];
  const atur = (bulan: readonly number[]) => f.ubah(k, keTeksBulan([...new Set([...bulan, ...terkunci])]));
  return (
    <Kolom {...kolom} grup>
      {({ id, ...a }, idLabel) => (
        <div className="flex flex-col gap-1.5">
          <ToggleGroup
            id={id}
            multiple
            role="group"
            aria-labelledby={idLabel}
            aria-describedby={a["aria-describedby"]}
            value={pilihan.map(String)}
            onValueChange={(v) => atur(v.map(Number))}
            spacing={1}
            className="grid w-full grid-cols-4 @md:grid-cols-6"
          >
            {SEMUA_BULAN.map((b) => (
              <ToggleGroupItem
                key={b}
                value={String(b)}
                aria-label={terkunci.includes(b) ? `${NAMA_BULAN[b - 1]}, sudah ada catatannya` : NAMA_BULAN[b - 1]}
                disabled={terkunci.includes(b)}
                className="h-8 border border-input bg-background text-[13px] font-normal hover:bg-muted aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:font-medium aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/85 pointer-coarse:h-11"
              >
                {BULAN_SINGKAT[b - 1]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <div className="-ml-2 flex flex-wrap items-center gap-x-1 text-[13px]">
            <Button size="xs" variant="ghost" className="text-primary hover:text-primary pointer-coarse:h-11" onClick={() => atur(SEMUA_BULAN)}>
              Setiap bulan
            </Button>
            <Button
              size="xs"
              variant="ghost"
              className="text-muted-foreground pointer-coarse:h-11"
              disabled={pilihan.length === terkunci.length}
              onClick={() => atur([])}
            >
              Kosongkan
            </Button>
            <span className="ml-auto text-muted-foreground tabular-nums">{pilihan.length} bulan</span>
          </div>
        </div>
      )}
    </Kolom>
  );
}
