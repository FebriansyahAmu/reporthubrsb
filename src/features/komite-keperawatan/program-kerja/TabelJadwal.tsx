"use client";

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/shadcn/tooltip";
import { cn } from "@/lib/cn";
import { NAMA_BULAN } from "@/server/modules/komite-keperawatan/komkep.proker.aturan";
import type { KegiatanTampil, ProkerTampil } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { TandaJadwal, uraianJadwal } from "./bagian";
import { hitungKegiatan, KerangkaJadwal } from "./KerangkaJadwal";
import { MenuKegiatan } from "./MenuKegiatan";
import type { BolehKegiatan } from "./tampilan";

/** Jadwal setahun. Setiap jadwal adalah tombol yang membuka panelnya. */
export function TabelJadwal({
  data,
  boleh,
  onBuka,
  onUbah,
  onHapus,
}: {
  data: ProkerTampil;
  boleh: BolehKegiatan;
  onBuka: (jadwalId: string) => void;
  onUbah: (k: KegiatanTampil) => void;
  onHapus: (k: KegiatanTampil) => void;
}) {
  const { terlaksana, jumlah } = data.capaian.setahun;
  return (
    <TooltipProvider delay={250}>
      <KerangkaJadwal
        data={data}
        keterangan={`Jadwal kegiatan ${data.tahun} per bulan, dikelompokkan menurut subkomite`}
        sel={(k, bulan) => {
          const j = k.jadwal.find((x) => x.bulan === bulan);
          if (!j) return null;
          const uraian = uraianJadwal(j);
          return (
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    data-slot="kotak-jadwal"
                    data-jadwal={j.id}
                    data-keadaan={j.keadaan}
                    aria-label={`${k.nama}, ${NAMA_BULAN[bulan - 1]}, ${uraian}`}
                    onClick={() => onBuka(j.id)}
                    className="group/kotak grid min-h-10 w-full cursor-pointer place-items-center rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:ring-inset pointer-coarse:min-h-11"
                  />
                }
              >
                <TandaJadwal
                  keadaan={j.keadaan}
                  kelompok={k.kelompok}
                  laporan={j.laporan}
                  className="transition-transform duration-150 group-hover/kotak:scale-112 motion-reduce:transition-none"
                />
              </TooltipTrigger>
              <TooltipContent className="flex-col items-start gap-0.5 text-left">
                <span className="font-medium">
                  {NAMA_BULAN[bulan - 1]} {data.tahun}
                </span>
                <span className="first-letter:uppercase">{uraian}</span>
              </TooltipContent>
            </Tooltip>
          );
        }}
        akhir={(k) => {
          const h = hitungKegiatan(k);
          return (
            <div className="flex items-center justify-end gap-0.5">
              <span className="mr-auto text-[13px] text-muted-foreground tabular-nums">
                {h.selesai}/{h.jumlah}
                <span className="sr-only"> terlaksana</span>
              </span>
              <MenuKegiatan kegiatan={k} boleh={boleh} onUbah={onUbah} onHapus={onHapus} />
            </div>
          );
        }}
        jumlah={{
          label: "Terlaksana dari rencana",
          isi: (b) => {
            const e = data.evaluasi[b - 1];
            if (e.rencana === 0) return <span className="text-muted-foreground">–</span>;
            return (
              <span className={cn(e.terlaksana === e.rencana ? "font-semibold" : "text-muted-foreground")}>
                {e.terlaksana}/{e.rencana}
              </span>
            );
          },
          total: `${terlaksana}/${jumlah}`,
        }}
      />
    </TooltipProvider>
  );
}
