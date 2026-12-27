"use client";

import Link from "next/link";
import { CircleCheckBig, CornerDownRight, PencilLine } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import type { TindakTampil } from "@/server/modules/komite-keperawatan/komkep.rapat.service";
import { PenanggungJawab, TargetTindak } from "./bagian";

/** Satu tindak lanjut di daftar maupun di halaman rapatnya. Wadahnya harus `@container`. */
export function BarisTindak({
  tindak: t,
  hariIni,
  asal,
  butir,
  onCatat,
}: {
  tindak: TindakTampil;
  hariIni: string;
  /** Rapat asalnya, di daftar lintas rapat. */
  asal?: { href: string; label: string };
  /** Nomor butir agendanya, di halaman rapatnya. */
  butir?: number;
  onCatat?: () => void;
}) {
  const selesai = t.selesaiTanggal !== null;
  return (
    <li data-tindak={t.keadaan} className="grid gap-x-6 gap-y-2 px-4 py-3 @2xl:grid-cols-[minmax(0,1fr)_auto] @2xl:items-start">
      <div className="min-w-0">
        <p className="leading-snug font-medium wrap-anywhere">{t.uraian}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
          <PenanggungJawab nama={t.pj} className="text-foreground" />
          {butir !== undefined && <span>Agenda {butir}</span>}
          {asal && (
            <Link
              href={asal.href}
              prefetch={false}
              className="inline-flex min-w-0 items-start gap-1 rounded-sm underline decoration-border-strong underline-offset-4 outline-none hover:text-primary hover:decoration-current focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11 pointer-coarse:items-center"
            >
              <CornerDownRight className="mt-0.5 size-3.5 shrink-0 pointer-coarse:mt-0" aria-hidden />
              <span className="min-w-0 wrap-anywhere">{asal.label}</span>
            </Link>
          )}
        </div>
        {t.catatan && <p className="mt-1.5 border-l-2 pl-2.5 text-[13px] whitespace-pre-line wrap-anywhere text-muted-foreground">{t.catatan}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 @2xl:justify-end">
        <TargetTindak tindak={t} hariIni={hariIni} />
        {onCatat && (
          <Button size="xs" variant={selesai ? "ghost" : "outline"} className="ml-auto pointer-coarse:h-11 pointer-coarse:px-3 @2xl:ml-0" onClick={onCatat}>
            {selesai ? <PencilLine data-icon="inline-start" aria-hidden /> : <CircleCheckBig data-icon="inline-start" aria-hidden />}
            {selesai ? "Ubah" : "Tandai selesai"}
            <span className="sr-only">: {t.uraian}</span>
          </Button>
        )}
      </div>
    </li>
  );
}
