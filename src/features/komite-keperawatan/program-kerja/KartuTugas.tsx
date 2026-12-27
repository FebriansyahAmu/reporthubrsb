"use client";

import { useId, useState } from "react";
import { CalendarClock, ChevronDown, CircleAlert, CircleCheckBig, ClipboardCheck, FileWarning, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/shadcn/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/shadcn/empty";
import { cn } from "@/lib/cn";
import { NAMA_BULAN, type JenisTugas, type Tugas } from "@/server/modules/komite-keperawatan/komkep.proker.aturan";
import { KELOMPOK_PROKER } from "@/server/modules/komite-keperawatan/komkep.proker.constants";
import { tanggalPendek } from "../tampilan";
import type { BolehKegiatan } from "./tampilan";

const IKON: Record<JenisTugas, LucideIcon> = { TERLEWAT: CircleAlert, EVALUASI: ClipboardCheck, LAPORAN: FileWarning, BULAN_INI: CalendarClock };
/** Tampil sebelum "Lihat semua" ditekan. */
const AWAL = 4;

function uraian(t: Tugas): string {
  const bulan = NAMA_BULAN[t.bulan - 1];
  const batas = t.batas && `${t.mendesak ? "lewat batas" : "paling lambat"} ${tanggalPendek(t.batas)}`;
  if (t.jenis === "TERLEWAT") return `Terlewat, rencananya ${bulan}`;
  if (t.jenis === "BULAN_INI") return "Dijadwalkan bulan ini";
  return t.jenis === "LAPORAN" ? `Laporan kegiatan ${bulan} ${batas}` : `Laporan ${batas}`;
}

/** Yang perlu dikerjakan sekarang; yang mendesak di atas. */
export function KartuTugas({
  tugas,
  boleh,
  onJadwal,
  onEvaluasi,
}: {
  tugas: Tugas[];
  boleh: BolehKegiatan;
  onJadwal: (jadwalId: string) => void;
  onEvaluasi: () => void;
}) {
  const id = useId();
  const [semua, setSemua] = useState(false);
  const mendesak = tugas.filter((t) => t.mendesak).length;
  const tampil = semua ? tugas : tugas.slice(0, AWAL);

  return (
    <Card data-uji="tugas" className={cn("h-full", tugas.length > 0 && "gap-2 pb-0")}>
      <CardHeader>
        <CardTitle>
          <h2>Perlu dikerjakan</h2>
        </CardTitle>
        {tugas.length > 0 && (
          <CardAction className="flex gap-1">
            {mendesak > 0 && (
              <Badge variant="danger" className="tabular-nums">
                {mendesak} mendesak
              </Badge>
            )}
            <Badge variant="secondary" className="tabular-nums">
              {tugas.length} tugas
            </Badge>
          </CardAction>
        )}
      </CardHeader>
      {tugas.length === 0 ? (
        <CardContent className="my-auto">
          <Empty className="py-4">
            <EmptyHeader>
              <EmptyMedia variant="icon" className="bg-success-soft text-success-ink">
                <CircleCheckBig aria-hidden />
              </EmptyMedia>
              <EmptyTitle>Tidak ada yang tertunggak</EmptyTitle>
              <EmptyDescription>Semua jadwal, laporan, dan evaluasi sampai hari ini sudah beres.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </CardContent>
      ) : (
        <>
          <ul id={id} className={cn("divide-y border-t", semua && tugas.length > 6 && "max-h-88 overflow-y-auto overscroll-contain")}>
            {tampil.map((t) => {
              const Ikon = IKON[t.jenis];
              const judul = t.kegiatan ?? `Evaluasi ${NAMA_BULAN[t.bulan - 1]}`;
              const label = t.jenis === "EVALUASI" || t.jenis === "LAPORAN" ? (boleh.buat ? "Unggah" : "Lihat") : boleh.ubah ? "Catat" : "Lihat";
              return (
                <li key={`${t.jenis}-${t.jadwalId ?? t.bulan}`} data-tugas={t.jenis} className="flex items-center gap-3 px-4 py-2">
                  <span
                    className={cn("grid size-7 shrink-0 place-items-center rounded-lg", t.mendesak ? "bg-danger-soft text-danger-ink" : "bg-brand-soft text-brand")}
                    aria-hidden
                  >
                    <Ikon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 leading-snug font-medium wrap-break-word">
                      {judul}
                    </p>
                    <p className="text-[13px] text-muted-foreground">
                      {t.kelompok && `${KELOMPOK_PROKER[t.kelompok].singkat}. `}
                      {uraian(t)}
                    </p>
                  </div>
                  <Button
                    size="xs"
                    variant="outline"
                    className="pointer-coarse:h-11 pointer-coarse:px-3"
                    aria-label={`${label}: ${judul}, ${NAMA_BULAN[t.bulan - 1]}`}
                    onClick={() => (t.jadwalId ? onJadwal(t.jadwalId) : onEvaluasi())}
                  >
                    {label}
                  </Button>
                </li>
              );
            })}
          </ul>
          {tugas.length > AWAL && (
            <Button
              size="sm"
              variant="ghost"
              aria-expanded={semua}
              aria-controls={id}
              className="mt-auto h-9 w-full rounded-none border-t border-t-border text-muted-foreground pointer-coarse:h-11"
              onClick={() => setSemua((s) => !s)}
            >
              {semua ? "Ringkas" : `Lihat ${tugas.length - AWAL} lainnya`}
              <ChevronDown data-icon="inline-end" className={cn("transition-transform motion-reduce:transition-none", semua && "rotate-180")} aria-hidden />
            </Button>
          )}
        </>
      )}
    </Card>
  );
}
