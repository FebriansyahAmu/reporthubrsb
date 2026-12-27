"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/shadcn/toggle-group";
import { BULAN_SINGKAT, NAMA_BULAN, SEMUA_BULAN } from "@/server/modules/komite-keperawatan/komkep.proker.aturan";
import { DAFTAR_KELOMPOK, KELOMPOK_PROKER } from "@/server/modules/komite-keperawatan/komkep.proker.constants";
import type { ProkerTampil } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { labelKeadaan, LencanaLaporan, TandaJadwal, TandaKelompok } from "./bagian";
import { bulanAwal, bulanBerjalan } from "./jadwal";

/** Layar sempit: satu bulan sekaligus, bukan tabel dua belas kolom. */
export function JadwalPerBulan({ data, onBuka }: { data: ProkerTampil; onBuka: (jadwalId: string) => void }) {
  const [bulan, setBulan] = useState(() => bulanAwal(data));
  const kini = bulanBerjalan(data);
  const deret = useRef<HTMLDivElement>(null);
  // Bulan yang terbuka dibawa ke tengah deretnya, tanpa menggulir halaman.
  useEffect(() => {
    const d = deret.current;
    const tombol = d?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (d && tombol) d.scrollLeft = tombol.offsetLeft - (d.clientWidth - tombol.offsetWidth) / 2;
  }, [bulan]);

  const { rencana, terlaksana } = data.evaluasi[bulan - 1];
  return (
    <div>
      <div ref={deret} className="gulir-pudar relative overflow-x-auto border-b px-3 py-2">
        <ToggleGroup aria-label="Bulan" value={[String(bulan)]} onValueChange={([v]) => v && setBulan(Number(v))} spacing={1}>
          {SEMUA_BULAN.map((b) => (
            <ToggleGroupItem
              key={b}
              value={String(b)}
              aria-label={`${NAMA_BULAN[b - 1]}, ${data.evaluasi[b - 1].rencana} kegiatan${b === kini ? ", bulan ini" : ""}`}
              className="relative h-7 gap-1 px-2.5 text-[13px] font-normal text-muted-foreground aria-pressed:bg-primary aria-pressed:font-medium aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/85 pointer-coarse:h-11"
            >
              {BULAN_SINGKAT[b - 1]}
              {b === kini && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <p className="px-4 pt-3 text-[13px] text-muted-foreground tabular-nums" role="status">
        <span className="font-semibold text-foreground">
          {NAMA_BULAN[bulan - 1]} {data.tahun}
        </span>
        {rencana > 0 ? `, ${terlaksana} dari ${rencana} terlaksana` : ", tidak ada kegiatan yang dijadwalkan"}
      </p>
      <div className="pb-2">
        {DAFTAR_KELOMPOK.map((g) => {
          const isi = data.kegiatan.flatMap((k) => (k.kelompok === g ? k.jadwal.filter((j) => j.bulan === bulan).map((j) => ({ k, j })) : []));
          if (isi.length === 0) return null;
          return (
            <section key={g} aria-label={KELOMPOK_PROKER[g].label} className="pt-3">
              <h3 className="px-4 pb-1 text-[13px] font-medium">
                <TandaKelompok kelompok={g} />
              </h3>
              <ul className="divide-y">
                {isi.map(({ k, j }) => (
                  <li key={j.id}>
                    <button
                      type="button"
                      data-slot="kotak-jadwal"
                      data-jadwal={j.id}
                      data-keadaan={j.keadaan}
                      onClick={() => onBuka(j.id)}
                      className="flex min-h-11 w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:ring-inset"
                    >
                      <TandaJadwal keadaan={j.keadaan} kelompok={k.kelompok} />
                      <span className="min-w-0 flex-1">
                        <span className="block leading-snug wrap-break-word">{k.nama}</span>
                        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground">
                          {labelKeadaan(j)}
                          <LencanaLaporan laporan={j.laporan} />
                        </span>
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
