"use client";

import Link from "next/link";
import { Clock, FileText, MapPin, NotebookPen, SearchX, UsersRound } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/shadcn/badge";
import { Button, buttonVariants } from "@/components/shadcn/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/shadcn/empty";
import { cn } from "@/lib/cn";
import { jarakTarget, rapatEtik, rentangJam } from "@/server/modules/komite-keperawatan/komkep.rapat.aturan";
import { JENIS_RAPAT } from "@/server/modules/komite-keperawatan/komkep.rapat.constants";
import type { BarisDaftarRapat, RapatRingkas } from "@/server/modules/komite-keperawatan/komkep.rapat.service";
import type { BolehKegiatan } from "../program-kerja/tampilan";
import { KeteranganTersamar, LencanaRapat, LencanaTerbatas, TandaPenyelenggara, UbinTanggal } from "./bagian";
import { kelompokkanRapat } from "./daftar";
import { JudulKelompok } from "./JudulKelompok";
import { PATH_RAPAT, tanggalBerhari } from "./tampilan";

/** Jadwal rapat satu tahun; yang menunggu hasil di paling atas. */
export function TabJadwal({
  rapat,
  hariIni,
  boleh,
  onAturUlang,
}: {
  rapat: BarisDaftarRapat[];
  hariIni: string;
  boleh: BolehKegiatan;
  onAturUlang: () => void;
}) {
  const { perluHasil, akanDatang, sudahLewat } = kelompokkanRapat(rapat, hariIni);
  const kelompok = [
    { judul: "Perlu hasil", isi: perluHasil },
    { judul: "Akan datang", isi: akanDatang },
    { judul: "Sudah lewat", isi: sudahLewat },
  ].filter((k) => k.isi.length > 0);

  if (kelompok.length === 0) {
    return (
      <Empty className="py-12">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <SearchX aria-hidden />
          </EmptyMedia>
          <EmptyTitle>Tidak ada rapat yang cocok</EmptyTitle>
          <EmptyDescription>Longgarkan saringannya, atau pilih tahun lain.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button size="sm" variant="outline" className="pointer-coarse:h-11" onClick={onAturUlang}>
            Atur ulang saringan
          </Button>
        </EmptyContent>
      </Empty>
    );
  }
  return kelompok.map((k) => (
    <section key={k.judul} data-kelompok={k.judul}>
      <JudulKelompok jumlah={k.isi.length}>{k.judul}</JudulKelompok>
      <ul className="divide-y border-b last:border-b-0">
        {k.isi.map((r, i) =>
          r.tersamar ? (
            <li key={`${r.tanggal}-${r.jamMulai}-${i}`} data-uji="tersamar" className="flex items-center gap-3.5 px-4 py-3">
              <UbinTanggal tanggal={r.tanggal} penyelenggara={null} redup />
              <div>
                <KeteranganTersamar>Rapat terbatas</KeteranganTersamar>
                <p className="mt-0.5 text-[13px] text-muted-foreground">
                  <span className="sr-only">{tanggalBerhari(r.tanggal)}, </span>
                  {rentangJam(r)} WITA
                </p>
              </div>
            </li>
          ) : (
            <Baris key={r.id} r={r} hariIni={hariIni} bolehIsi={boleh.ubah && (boleh.disiplin || !rapatEtik(r))} />
          ),
        )}
      </ul>
    </section>
  ));
}

const Fakta = ({ ikon: Ikon, children }: { ikon: typeof Clock; children: ReactNode }) => (
  <span className="inline-flex min-w-0 items-center gap-1">
    <Ikon className="size-3.5 shrink-0" aria-hidden />
    <span className="min-w-0 wrap-anywhere">{children}</span>
  </span>
);

function Baris({ r, hariIni, bolehIsi }: { r: RapatRingkas; hariIni: string; bolehIsi: boolean }) {
  const href = `${PATH_RAPAT}/${r.id}`;
  const batal = r.keadaan === "DIBATALKAN";
  const jarak = r.keadaan === "TERJADWAL" ? jarakTarget(r.tanggal, hariIni) : "";
  const isiHasil = r.keadaan === "PERLU_HASIL" && bolehIsi;
  return (
    <li data-rapat={r.id} className="relative flex items-start gap-3.5 px-4 py-3 transition-colors hover:bg-muted/50 @2xl:items-center">
      <UbinTanggal tanggal={r.tanggal} penyelenggara={r.penyelenggara} redup={batal} />
      <div className="grid min-w-0 flex-1 gap-x-6 gap-y-2 @2xl:grid-cols-[minmax(0,1fr)_auto] @2xl:items-center">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {/* Seluruh baris bisa diklik; tombol di dalamnya berada di atas tautan ini. */}
            <Link
              href={href}
              className={cn(
                "rounded-sm leading-snug font-medium wrap-anywhere outline-none after:absolute after:inset-0 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring",
                batal && "text-muted-foreground line-through decoration-border-strong",
              )}
            >
              {r.judul}
              <span className="sr-only">, {tanggalBerhari(r.tanggal)}</span>
            </Link>
            {r.terbatas && <LencanaTerbatas />}
            {jarak && <Badge variant={r.tanggal === hariIni ? "default" : "info"}>{jarak}</Badge>}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
            <Fakta ikon={Clock}>{rentangJam(r)}</Fakta>
            {r.tempat && <Fakta ikon={MapPin}>{r.tempat}</Fakta>}
            <TandaPenyelenggara penyelenggara={r.penyelenggara} />
            <span>{JENIS_RAPAT[r.jenis].label}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-muted-foreground tabular-nums @2xl:justify-end">
          {r.diundang > 0 && !batal && (
            <Fakta ikon={UsersRound}>{r.ditandai > 0 ? `${r.hadir} dari ${r.diundang} hadir` : `${r.diundang} diundang`}</Fakta>
          )}
          {r.dokumen > 0 && <Fakta ikon={FileText}>{r.dokumen} dokumen</Fakta>}
          {isiHasil ? (
            <Link
              href={`${href}?isi=1`}
              prefetch={false}
              data-slot="button"
              className={cn(buttonVariants({ size: "xs" }), "relative ml-auto pointer-coarse:h-11 pointer-coarse:px-3 @2xl:ml-0")}
            >
              <NotebookPen data-icon="inline-start" aria-hidden />
              Isi hasil
              <span className="sr-only"> {r.judul}</span>
            </Link>
          ) : (
            r.keadaan !== "TERJADWAL" && <LencanaRapat keadaan={r.keadaan} />
          )}
        </div>
      </div>
    </li>
  );
}
