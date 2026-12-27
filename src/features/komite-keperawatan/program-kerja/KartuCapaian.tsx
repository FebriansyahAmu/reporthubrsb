"use client";

import { useState } from "react";
import { CircleCheck, TriangleAlert } from "lucide-react";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/shadcn/card";
import { ToggleGroup, ToggleGroupItem } from "@/components/shadcn/toggle-group";
import { cn } from "@/lib/cn";
import { NAMA_BULAN, persenCapaian, targetTercapai, type Capaian } from "@/server/modules/komite-keperawatan/komkep.proker.aturan";
import type { KelompokProker } from "@/server/modules/komite-keperawatan/komkep.proker.constants";
import type { ProkerTampil } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { TandaKelompok } from "./bagian";
import { warnaKelompok } from "./tampilan";

const PILIHAN = "h-6 px-2 text-xs font-normal text-muted-foreground aria-pressed:bg-background aria-pressed:font-medium aria-pressed:text-foreground aria-pressed:shadow-xs pointer-coarse:h-11 pointer-coarse:px-3";

/** Capaian seluruh komite dan tiap subkomite terhadap satu garis target yang sama. */
export function KartuCapaian({ data }: { data: ProkerTampil }) {
  const { capaian: c, targetPersen: target } = data;
  const [pilihan, setPilihan] = useState<"berjalan" | "setahun">(c.sampai > 0 ? "berjalan" : "setahun");
  const berjalan = pilihan === "berjalan" && c.sampai > 0;
  const baris: { kelompok: KelompokProker | null; nilai: Capaian }[] = [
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
        {/* Barisnya mengisi tinggi kartu; garis targetnya tetap menyambung. */}
        <div className="grid flex-1 auto-rows-fr grid-cols-[minmax(0,1fr)_auto] gap-x-3 @md/capaian:grid-cols-[9.5rem_minmax(0,1fr)_6.5rem]">
          {baris.map(({ kelompok, nilai }) => {
            const persen = persenCapaian(nilai, target);
            const tercapai = persen !== null && targetTercapai(nilai, target);
            // Belum ada satu pun yang terlaksana: baru mulai, bukan tertinggal.
            const mulai = nilai.terlaksana === 0;
            const Ikon = tercapai ? CircleCheck : TriangleAlert;
            return (
              <div key={kelompok ?? "SEMUA"} data-capaian={kelompok ?? "SEMUA"} className="col-span-full grid grid-cols-subgrid items-center">
                <div className={cn("py-1.5 text-[13px] @max-md/capaian:pb-0", !kelompok && "font-semibold")}>
                  <TandaKelompok kelompok={kelompok} singkat />
                </div>
                <div
                  style={warnaKelompok(kelompok)}
                  className="relative flex items-center @max-md/capaian:order-last @max-md/capaian:col-span-full @max-md/capaian:h-6 @md/capaian:self-stretch"
                  aria-hidden
                >
                  <div className={cn("w-full overflow-hidden rounded-full bg-(--warna)/14", kelompok ? "h-2" : "h-3")}>
                    <div
                      className="h-full rounded-full bg-(--warna) transition-[width] duration-300 motion-reduce:transition-none"
                      style={{ width: `${nilai.jumlah > 0 ? (nilai.terlaksana / nilai.jumlah) * 100 : 0}%` }}
                    />
                  </div>
                  {/* Rapat dari baris ke baris, sehingga terbaca sebagai satu garis target. */}
                  <span className="absolute inset-y-0 w-0 border-l-2 border-dotted border-foreground/55" style={{ left: `${target}%` }} />
                </div>
                <div className="flex items-center justify-end gap-1.5 py-1.5 text-[13px] whitespace-nowrap tabular-nums @max-md/capaian:pb-0">
                  {persen === null ? (
                    <span className="text-muted-foreground">Tidak ada jadwal</span>
                  ) : (
                    <>
                      <span className={cn("flex items-center gap-1 font-semibold", !mulai && !tercapai && "text-warning-ink", mulai && "text-muted-foreground")}>
                        {!mulai && <Ikon className={cn("size-3.5", tercapai ? "text-success" : "text-warning")} aria-hidden />}
                        {persen}%
                        {!mulai && <span className="sr-only">{tercapai ? ", target tercapai" : ", di bawah target"}</span>}
                      </span>
                      <span className="text-right text-muted-foreground @md/capaian:min-w-10">
                        {nilai.terlaksana}/{nilai.jumlah}
                      </span>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="h-3 w-0 border-l-2 border-dotted border-foreground/55" aria-hidden />
          Target {target}% untuk seluruh komite dan tiap subkomite
        </p>
      </CardContent>
    </Card>
  );
}
