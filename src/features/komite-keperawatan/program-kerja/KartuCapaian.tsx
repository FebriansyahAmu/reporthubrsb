"use client";

import { useState } from "react";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/shadcn/card";
import { ToggleGroup, ToggleGroupItem } from "@/components/shadcn/toggle-group";
import { cn } from "@/lib/cn";
import { NAMA_BULAN } from "@/server/modules/komite-keperawatan/komkep.proker.aturan";
import type { ProkerTampil } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { GarisCapaian, type BarisCapaian } from "./GarisCapaian";

const PILIHAN = "h-6 px-2 text-xs font-normal text-muted-foreground aria-pressed:bg-background aria-pressed:font-medium aria-pressed:text-foreground aria-pressed:shadow-xs pointer-coarse:h-11 pointer-coarse:px-3";

/** Capaian seluruh komite dan tiap subkomite terhadap satu garis target yang sama. */
export function KartuCapaian({ data }: { data: ProkerTampil }) {
  const { capaian: c, targetPersen: target } = data;
  const [pilihan, setPilihan] = useState<"berjalan" | "setahun">(c.sampai > 0 ? "berjalan" : "setahun");
  const berjalan = pilihan === "berjalan" && c.sampai > 0;
  const baris: BarisCapaian[] = [
    { kelompok: null, nilai: berjalan ? c.berjalan : c.setahun },
    ...c.kelompok.map((k) => ({ kelompok: k.kelompok, nilai: berjalan ? k.berjalan : k.setahun })),
  ];
  const sampai = NAMA_BULAN[Math.max(0, c.sampai - 1)];

  return (
    <Card data-uji="capaian" className="@container/capaian h-full">
      <CardHeader>
        <CardTitle>
          <h2>Capaian</h2>
        </CardTitle>
        <CardDescription>
          {berjalan ? (c.sampai === 12 ? "Seluruh jadwal tahun ini." : `Jadwal Januari sampai ${sampai}, bulan yang sudah berakhir.`) : "Terhadap seluruh jadwal setahun."}
        </CardDescription>
        {c.sampai > 0 && c.sampai < 12 && (
          <CardAction>
            <ToggleGroup
              aria-label="Rentang capaian"
              value={[pilihan]}
              onValueChange={([v]) => v && setPilihan(v as typeof pilihan)}
              spacing={0}
              className="gap-0.5 bg-muted p-0.5"
            >
              <ToggleGroupItem value="berjalan" className={cn(PILIHAN, "rounded-md!")}>
                s.d. {sampai}
              </ToggleGroupItem>
              <ToggleGroupItem value="setahun" className={cn(PILIHAN, "rounded-md!")}>
                Setahun
              </ToggleGroupItem>
            </ToggleGroup>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        <GarisCapaian baris={baris} target={target} />
      </CardContent>
    </Card>
  );
}
