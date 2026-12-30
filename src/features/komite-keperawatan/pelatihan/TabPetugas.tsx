"use client";

import { useState, type MouseEvent, type RefObject } from "react";
import { ChevronRight, SearchX } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/shadcn/avatar";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/shadcn/empty";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/shadcn/sheet";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/shadcn/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/shadcn/toggle-group";
import { Sorot } from "@/features/form-rm/daftar-pasien/bagian";
import { cn } from "@/lib/cn";
import { PROFESI, type Profesi } from "@/server/modules/komite-keperawatan/komkep.constants";
import { belumDilatih } from "@/server/modules/komite-keperawatan/komkep.pelatihan.aturan";
import { STATUS_PESERTA } from "@/server/modules/komite-keperawatan/komkep.pelatihan.constants";
import type { PetugasPelatihan } from "@/server/modules/komite-keperawatan/komkep.pelatihan.service";
import { Halaman } from "../daftar/Halaman";
import { PER_HALAMAN } from "../daftar/saring";
import { inisial } from "../tampilan";
import { LencanaPeserta, TandaPrioritas } from "./bagian";
import { useDialogPelatihan } from "./dialog";
import { PelatihanOrang, TombolTambahPelatihan } from "./PelatihanOrang";
import { DAFTAR_KELOMPOK, KELOMPOK_PETUGAS, kunciPrioritas, type BarisPetugas, type HasilPetugas, type KelompokPetugas, type PelatihanDiikuti } from "./saring";
import { TAMPILAN_PRIORITAS } from "./tampilan";

const WARNA_PROFESI: Record<Profesi, string> = { PERAWAT: "bg-teal-soft text-teal-ink", BIDAN: "bg-plum-soft text-plum-ink" };
const SEMUA = "SEMUA";

export function SaringKelompok({ jumlah, value, onChange }: { jumlah: HasilPetugas["jumlah"]; value: KelompokPetugas | ""; onChange: (k: KelompokPetugas | "") => void }) {
  return (
    <ToggleGroup
      value={[value || SEMUA]}
      onValueChange={(v) => onChange(!v[0] || v[0] === SEMUA ? "" : (v[0] as KelompokPetugas))}
      size="sm"
      aria-label="Saring menurut rencananya"
      data-uji="saring-kelompok"
      className="max-w-full flex-wrap gap-1.5"
    >
      {([SEMUA, ...DAFTAR_KELOMPOK] as const).map((k) => (
        <ToggleGroupItem key={k} value={k} className="gap-1.5 border border-border bg-background aria-pressed:border-teal/50 aria-pressed:bg-teal-soft aria-pressed:text-teal-ink pointer-coarse:h-11">
          {k === SEMUA ? "Semua" : KELOMPOK_PETUGAS[k]} <span className="text-xs font-normal tabular-nums opacity-75">{jumlah[k]}</span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/** Sel di susunan bertumpuk: sejajar dengan nama. */
const SEL = "py-2.5 whitespace-normal @max-3xl:block @max-3xl:py-0.5 @max-3xl:pr-0 @max-3xl:pl-11";

/** Semua tenaga yang bertugas dan pelatihannya; klik namanya untuk melihat atau mengubah semuanya. */
export function TabPetugas({
  baris,
  semua,
  kunci,
  hal,
  tautan,
  onHal,
  panel,
  onAturUlang,
}: {
  baris: BarisPetugas[];
  /** Pelatihan tiap orang tanpa saringan apa pun, untuk panelnya. */
  semua: ReadonlyMap<string, PelatihanDiikuti[]>;
  kunci: string;
  hal: number;
  tautan: (hal: number) => string;
  onHal: (hal: number) => void;
  panel: RefObject<HTMLDivElement | null>;
  onAturUlang: () => void;
}) {
  const [orang, setOrang] = useState<PetugasPelatihan | null>(null);
  const [buka, dialog] = useDialogPelatihan();
  if (baris.length === 0) {
    return (
      <Empty className="py-14">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <SearchX aria-hidden />
          </EmptyMedia>
          <EmptyTitle>Tidak ada petugas yang cocok</EmptyTitle>
        </EmptyHeader>
        <EmptyContent>
          <Button size="sm" variant="outline" className="pointer-coarse:h-11" onClick={onAturUlang}>
            Atur ulang saringan
          </Button>
        </EmptyContent>
      </Empty>
    );
  }
  const jumlahHalaman = Math.ceil(baris.length / PER_HALAMAN);
  const kini = Math.min(hal, jumlahHalaman);
  const awal = (kini - 1) * PER_HALAMAN;
  const tampil = baris.slice(awal, awal + PER_HALAMAN);
  const pindah = (e: MouseEvent, h: number) => {
    // Ctrl/⌘-klik tetap membuka tab baru.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onHal(h);
    panel.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: "start" });
  };

  return (
    <>
      <Table className="@max-3xl:block @3xl:table-fixed" data-uji="tabel-petugas">
        <TableCaption className="sr-only">Petugas, unit, dan pelatihannya</TableCaption>
        <TableHeader className="@max-3xl:hidden">
          <TableRow className="bg-muted/60 hover:bg-muted/60">
            <TableHead scope="col" className="h-9 w-[32%] pl-4 text-xs text-muted-foreground">
              Nama
            </TableHead>
            <TableHead scope="col" className="h-9 w-[16%] text-xs text-muted-foreground">
              Unit
            </TableHead>
            <TableHead scope="col" className="h-9 pr-4 text-xs text-muted-foreground">
              Pelatihan
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="@max-3xl:block">
          {tampil.map((b) => (
            <Baris key={b.orang.id} b={b} kunci={kunci} onBuka={() => setOrang(b.orang)} tambah={<TombolTambahPelatihan orang={b.orang} buka={buka} className="relative z-1 h-6 px-2 text-xs text-primary hover:text-primary">Pelatihan</TombolTambahPelatihan>} />
          ))}
        </TableBody>
      </Table>
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 border-t px-4 py-2">
        <p className="text-[13px] text-muted-foreground tabular-nums">
          {jumlahHalaman > 1 && `${awal + 1}–${awal + tampil.length} dari `}
          {baris.length} orang
        </p>
        {jumlahHalaman > 1 && <Halaman hal={kini} jumlah={jumlahHalaman} tautan={tautan} onPindah={pindah} />}
      </div>
      <PanelPetugas orang={orang} diikuti={orang ? (semua.get(orang.id) ?? []) : []} onTutup={() => setOrang(null)} />
      {dialog}
    </>
  );
}

/** Paling banyak sekian lencana per orang; sisanya di panelnya. */
const MAKS_LENCANA = 3;

function Baris({ b, kunci, onBuka, tambah }: { b: BarisPetugas; kunci: string; onBuka: () => void; tambah: React.ReactNode }) {
  const { orang: o, diikuti } = b;
  const sisa = diikuti.length - MAKS_LENCANA;
  return (
    <TableRow data-petugas={o.id} className="group/baris hover:bg-muted/60 @max-3xl:relative @max-3xl:block @max-3xl:py-3 @max-3xl:pr-9 @max-3xl:pl-4">
      <TableHead scope="row" className="h-auto py-2.5 pl-4 font-normal whitespace-normal @max-3xl:block @max-3xl:p-0 @max-3xl:pb-1">
        <div className="flex items-center gap-3 @max-3xl:items-start">
          <Avatar aria-hidden>
            <AvatarFallback className={cn("text-xs font-medium", WARNA_PROFESI[o.profesi])}>{inisial(o.nama)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <button
              type="button"
              data-slot="nama-petugas"
              aria-haspopup="dialog"
              onClick={onBuka}
              className={cn(
                "cursor-pointer rounded-sm text-left font-medium wrap-break-word underline-offset-3 outline-none hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring",
                // Hanya di susunan bertumpuk: seluruh bloknya bisa diketuk.
                "@max-3xl:after:absolute @max-3xl:after:inset-0",
              )}
            >
              <Sorot teks={o.nama} kunci={kunci} />
            </button>
            <p className="text-xs text-muted-foreground">{PROFESI[o.profesi]}</p>
          </div>
        </div>
        <ChevronRight className="absolute top-1/2 right-3 hidden size-4 -translate-y-1/2 text-fg-subtle @max-3xl:block" aria-hidden />
      </TableHead>
      <TableCell className={SEL}>
        <p className={cn("wrap-break-word", !o.unit && "text-muted-foreground")}>{o.unit?.nama ?? "Belum ditempatkan"}</p>
        {o.rangkap && <p className="text-xs text-muted-foreground">Merangkap {o.rangkap.nama}</p>}
      </TableCell>
      <TableCell className={cn(SEL, "@3xl:pr-4")}>
        <div className="flex flex-wrap items-center gap-1.5">
          {diikuti.slice(0, MAKS_LENCANA).map((x) => (
            <LencanaDiikuti key={x.peserta.id} x={x} kunci={kunci} />
          ))}
          {sisa > 0 && (
            <Badge variant="secondary" className="tabular-nums">
              +{sisa}
              <span className="sr-only"> pelatihan lain</span>
            </Badge>
          )}
          {diikuti.length === 0 && (
            <>
              <span className="text-muted-foreground">Belum ada rencana</span>
              {tambah}
            </>
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}

/** Warnanya status; titik di depannya prioritas, hanya selama belum dilatih. */
function LencanaDiikuti({ x: { peserta: x, pelatihan: p }, kunci }: { x: PelatihanDiikuti; kunci: string }) {
  const prioritas = kunciPrioritas(p.prioritas);
  const perlu = belumDilatih(x.status);
  return (
    <LencanaPeserta status={x.status} className="max-w-full">
      <span className="sr-only">
        {STATUS_PESERTA[x.status]}
        {perlu && `, prioritas ${TAMPILAN_PRIORITAS[prioritas].label.toLowerCase()}`}:{" "}
      </span>
      {perlu && <TandaPrioritas prioritas={prioritas} className="size-2!" />}
      <span className="max-w-56 min-w-0 truncate" title={p.nama}>
        <Sorot teks={p.nama} kunci={kunci} />
      </span>
      {x.status === "SUDAH" && <span className="tabular-nums opacity-80">{x.tahun}</span>}
    </LencanaPeserta>
  );
}

function PanelPetugas({ orang, diikuti, onTutup }: { orang: PetugasPelatihan | null; diikuti: readonly PelatihanDiikuti[]; onTutup: () => void }) {
  const [buka, dialog] = useDialogPelatihan();
  // Isinya tetap ada selama panel meluncur keluar.
  const [terakhir, setTerakhir] = useState({ orang, diikuti });
  if (orang && (terakhir.orang !== orang || terakhir.diikuti !== diikuti)) setTerakhir({ orang, diikuti });
  const isi = orang ? { orang, diikuti } : terakhir;
  return (
    <Sheet open={orang !== null} onOpenChange={(b) => !b && onTutup()}>
      <SheetContent data-uji="panel-petugas" className="tema-netral gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        {isi.orang && (
          <>
            <SheetHeader className="gap-1 border-b p-4 pr-13">
              <SheetTitle className="leading-snug wrap-anywhere">{isi.orang.nama}</SheetTitle>
              <SheetDescription>
                {PROFESI[isi.orang.profesi]}, {isi.orang.unit?.nama ?? "belum ditempatkan"}
              </SheetDescription>
            </SheetHeader>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
              <PelatihanOrang orang={isi.orang} diikuti={isi.diikuti} buka={buka} />
              <TombolTambahPelatihan orang={isi.orang} buka={buka} className="mt-4 border-primary/40 text-primary hover:bg-teal-soft hover:text-primary" />
            </div>
          </>
        )}
        {dialog}
      </SheetContent>
    </Sheet>
  );
}
