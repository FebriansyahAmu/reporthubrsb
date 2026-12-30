import { CircleCheck, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/cn";
import { persenCapaian, targetTercapai, type Capaian } from "@/server/modules/komite-keperawatan/komkep.proker.aturan";
import type { KelompokProker } from "@/server/modules/komite-keperawatan/komkep.proker.constants";
import { TandaKelompok } from "./bagian";
import { warnaKelompok } from "./tampilan";

/** `kelompok` null = seluruh komite. */
export type BarisCapaian = { kelompok: KelompokProker | null; nilai: Capaian };

/** Capaian seluruh komite dan tiap subkomite terhadap satu garis target. Pembungkusnya `@container/capaian`. */
export function GarisCapaian({ baris, target }: { baris: readonly BarisCapaian[]; target: number }) {
  return (
    <>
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
    </>
  );
}
