import Link from "next/link";
import { ArrowDown, ArrowUp, ChevronRight, ChevronsUpDown, CircleAlert } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/shadcn/avatar";
import { Button, buttonVariants } from "@/components/shadcn/button";
import { Progress } from "@/components/shadcn/progress";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/shadcn/table";
import { Sorot } from "@/features/form-rm/daftar-pasien/bagian";
import { cn } from "@/lib/cn";
import { PROFESI, STATUS_KERJA, TAHAP_PROSES, type Profesi, type StatusKredensial } from "@/server/modules/komite-keperawatan/komkep.constants";
import type { BarisTenaga } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { LencanaStatus, TandaDisiplin, TandaTanpaSip } from "../bagian";
import { inisial, masaTerpakai, sisaWaktu, tanggalPendek } from "../tampilan";
import { PATH_TENAGA, type Arah, type Urutan } from "./saring";

/** Lingkaran inisial dibedakan menurut profesi; profesinya juga tertulis. */
const WARNA_PROFESI: Record<Profesi, string> = {
  PERAWAT: "bg-teal-soft text-teal-ink",
  BIDAN: "bg-plum-soft text-plum-ink",
};

/** Bilah masa SIP. "Aktif" sengaja pudar: yang perlu ditindak harus lebih menonjol. */
const WARNA_MASA: Record<StatusKredensial, string> = {
  AKTIF: "text-success/45",
  SEGERA: "text-warning",
  PENGURUSAN: "text-danger",
  KEDALUWARSA: "text-danger",
  BELUM_ADA: "text-danger",
  TIDAK_BERLAKU: "text-danger",
  TIDAK_BERTUGAS: "text-muted-foreground/40",
};

/** Sel di susunan bertumpuk: label kolom disisipkan lewat `data-label`, sejajar dengan nama. */
const SEL = cn(
  "py-2.5 whitespace-normal",
  "@max-3xl:flex @max-3xl:items-baseline @max-3xl:gap-3 @max-3xl:py-1 @max-3xl:pr-0 @max-3xl:pl-11",
  "@max-3xl:before:w-11 @max-3xl:before:shrink-0 @max-3xl:before:text-xs @max-3xl:before:text-muted-foreground @max-3xl:before:content-[attr(data-label)]",
);

/** Kolom kanan susunan bertumpuk yang dua kolom. */
const KANAN = "@xl:@max-3xl:col-start-2 @xl:@max-3xl:pl-0";

/** Kolom Disiplin berdiri sendiri bila muat; di antara keduanya, catatannya menumpang di kolom Status. */
const KOLOM_DISIPLIN = "@3xl:@max-5xl:hidden";
const MENUMPANG = "hidden @3xl:@max-5xl:inline-flex";

/** Baris orang yang tindakan disiplinnya belum selesai. */
const SOROT = "bg-warning-soft/55 shadow-[inset_4px_0_0_var(--warning)] hover:bg-warning-soft";

/**
 * Tabel tenaga. Wadah < 48rem → tiap orang menjadi blok berlabel (dua kolom mulai 36rem),
 * sehingga tidak pernah perlu digeser mendatar, dan seluruh bloknya bisa diketuk.
 */
export function TabelTenaga({
  baris,
  kunci,
  hariIni,
  disiplin,
  urut,
  arah,
  onUrut,
}: {
  baris: BarisTenaga[];
  kunci: string;
  hariIni: string;
  /** Pembacanya pemegang izin disiplin. */
  disiplin: boolean;
  urut: Urutan;
  arah: Arah;
  onUrut: (kolom: Urutan) => void;
}) {
  const kepala = { urut, arah, onUrut };
  return (
    <Table className="@max-3xl:block @3xl:table-fixed">
      <TableCaption className="sr-only">Tenaga keperawatan, unit, masa berlaku SIP, dan status kredensialingnya</TableCaption>
      <TableHeader className="@max-3xl:hidden">
        <TableRow className="bg-muted/60 hover:bg-muted/60">
          <KepalaUrut {...kepala} kolom="nama" label="Nama" className="pl-4" />
          <KepalaUrut {...kepala} kolom="unit" label="Unit" className="w-[16%]" />
          <KepalaUrut {...kepala} kolom="berakhir" label="Masa SIP" className="w-[23%]" />
          <TableHead scope="col" className="h-9 w-40 text-xs text-muted-foreground">
            Status
          </TableHead>
          {disiplin && (
            <TableHead scope="col" className={cn("h-9 w-37 text-xs text-muted-foreground", KOLOM_DISIPLIN)}>
              Disiplin
            </TableHead>
          )}
          <TableHead scope="col" className="h-9 w-22 pr-4">
            <span className="sr-only">Detail</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="@max-3xl:block">
        {baris.map((b) => (
          <Baris key={b.id} b={b} kunci={kunci} hariIni={hariIni} disiplin={disiplin} />
        ))}
      </TableBody>
    </Table>
  );
}

function KepalaUrut({
  kolom,
  label,
  urut,
  arah,
  onUrut,
  className,
}: {
  kolom: Urutan;
  label: string;
  urut: Urutan;
  arah: Arah;
  onUrut: (kolom: Urutan) => void;
  className?: string;
}) {
  const aktif = urut === kolom;
  const Ikon = !aktif ? ChevronsUpDown : arah === "naik" ? ArrowUp : ArrowDown;
  return (
    <TableHead scope="col" aria-sort={aktif ? (arah === "naik" ? "ascending" : "descending") : undefined} className={cn("h-9", className)}>
      <Button
        variant="ghost"
        size="xs"
        aria-description="Klik untuk mengurutkan"
        className={cn("-ml-2 pointer-coarse:h-11", !aktif && "text-muted-foreground")}
        onClick={() => onUrut(kolom)}
      >
        {label}
        <Ikon data-icon="inline-end" className={aktif ? "text-primary" : "opacity-60"} aria-hidden />
      </Button>
    </TableHead>
  );
}

function Baris({ b, kunci, hariIni, disiplin }: { b: BarisTenaga; kunci: string; hariIni: string; disiplin: boolean }) {
  const href = `${PATH_TENAGA}/${b.id}`;
  // Hanya terisi bagi pemegang izin disiplin: bagi yang lain barisnya sama dengan baris lain.
  const disorot = Boolean(b.disiplin?.berjalan);
  return (
    <TableRow data-tenaga={b.id} data-disorot={disorot ? "" : undefined} className={cn(disorot ? SOROT : "hover:bg-muted/60", "group/baris @max-3xl:relative @max-3xl:block @max-3xl:py-3 @max-3xl:pr-9 @max-3xl:pl-4 @xl:@max-3xl:grid @xl:@max-3xl:grid-cols-[minmax(0,1fr)_17rem] @xl:@max-3xl:grid-rows-[auto_1fr] @xl:@max-3xl:gap-x-4")}>
      <TableHead scope="row" className="h-auto py-2.5 pl-4 font-normal whitespace-normal @max-3xl:block @max-3xl:px-0 @max-3xl:pt-0 @max-3xl:pb-1">
        <div className="flex items-center gap-3 @max-3xl:items-start">
          <Avatar aria-hidden>
            <AvatarFallback className={cn("text-xs font-medium", WARNA_PROFESI[b.profesi])}>{inisial(b.nama)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <Link
              href={href}
              prefetch={false}
              className={cn(
                "rounded-sm font-medium wrap-break-word underline-offset-3 outline-none hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring",
                // Hanya di susunan bertumpuk: di sana <tr> adalah blok biasa, jadi `relative`-nya pasti berlaku.
                "@max-3xl:after:absolute @max-3xl:after:inset-0",
              )}
            >
              <Sorot teks={b.nama} kunci={kunci} />
            </Link>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
              <span>{b.jabatan || PROFESI[b.profesi]}</span>
              <span className="tabular-nums">
                {b.nip ? (
                  <>
                    NIP <Sorot teks={b.nip} kunci={kunci} />
                  </>
                ) : (
                  "Tanpa NIP"
                )}
              </span>
              {b.temuan.includes("NIP") && (
                <span className="inline-flex items-center gap-1 text-warning-ink">
                  <CircleAlert className="size-3.5 text-warning" aria-hidden />
                  NIP perlu diperbaiki
                </span>
              )}
            </p>
          </div>
        </div>
        <ChevronRight className="absolute top-1/2 right-3 hidden size-4 -translate-y-1/2 text-fg-subtle @max-3xl:block" aria-hidden />
      </TableHead>

      <TableCell data-label="Unit" className={cn(SEL, "@xl:@max-3xl:col-start-1 @xl:@max-3xl:row-start-2")}>
        <div className="min-w-0 @max-3xl:flex @max-3xl:flex-wrap @max-3xl:items-baseline @max-3xl:gap-x-2">
          <p className={cn("wrap-break-word", !b.unit && "text-muted-foreground")}>{b.unit?.nama ?? "Belum ditempatkan"}</p>
          {b.rangkap && <p className="text-xs text-muted-foreground">Merangkap {b.rangkap.nama}</p>}
        </div>
      </TableCell>

      <TableCell data-label="SIP" className={cn(SEL, KANAN, "@xl:@max-3xl:row-start-1")}>
        {b.sip ? <MasaSip b={b} sip={b.sip} hariIni={hariIni} /> : <p className="text-muted-foreground">Belum ada</p>}
      </TableCell>

      <TableCell data-label="Status" className={cn(SEL, KANAN, "@xl:@max-3xl:row-start-2")}>
        <div className="flex min-w-0 flex-col items-start gap-1">
          {/* "Aktif" adalah keadaan biasa: dibuat tenang supaya yang perlu ditindak lebih menonjol. */}
          <LencanaStatus
            status={b.status}
            className={cn(b.status === "AKTIF" && "border-border bg-background text-foreground [&>svg]:text-success")}
          />
          {b.status === "TIDAK_BERTUGAS" && <p className="text-xs text-muted-foreground">{STATUS_KERJA[b.statusKerja]}</p>}
          {b.tahap && b.tahap !== "BELUM_DIRINCI" ? (
            <p className="text-xs text-muted-foreground">Diurus: {TAHAP_PROSES[b.tahap]}</p>
          ) : (
            // "Dalam pengurusan" sudah mengatakannya.
            b.tahap && b.status !== "PENGURUSAN" && <p className="text-xs text-muted-foreground">Sedang diurus</p>
          )}
          {b.melayaniTanpaSip && <TandaTanpaSip />}
          {b.disiplin && <TandaDisiplin d={b.disiplin} className={MENUMPANG} />}
        </div>
      </TableCell>

      {disiplin && (
        // Di susunan bertumpuk, barisnya hanya muncul pada orang yang punya catatan.
        <TableCell data-label="Disiplin" className={cn(SEL, KANAN, KOLOM_DISIPLIN, "@xl:@max-3xl:row-start-3", !b.disiplin && "@max-3xl:hidden")}>
          {b.disiplin && <TandaDisiplin d={b.disiplin} />}
        </TableCell>
      )}

      <TableCell className="py-2.5 pr-4 text-right @max-3xl:hidden">
        <Link
          href={href}
          prefetch={false}
          data-slot="button"
          className={cn(
            buttonVariants({ variant: "outline", size: "xs" }),
            "group-hover/baris:border-primary/40 group-hover/baris:text-primary hover:bg-teal-soft hover:text-primary pointer-coarse:h-11 pointer-coarse:px-3",
          )}
        >
          Detail
          <span className="sr-only"> {b.nama}</span>
          <ChevronRight data-icon="inline-end" aria-hidden />
        </Link>
      </TableCell>
    </TableRow>
  );
}

/** Tanggal berakhir, sisa waktunya, dan bagian masa berlaku yang sudah terpakai (penuh = habis). */
function MasaSip({ b, sip, hariIni }: { b: BarisTenaga; sip: NonNullable<BarisTenaga["sip"]>; hariIni: string }) {
  const lewat = sip.sampai < hariIni;
  const terpakai = masaTerpakai(sip.terbit, sip.sampai, hariIni);
  return (
    <div className="w-full max-w-60 min-w-0">
      <p className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="tabular-nums">{tanggalPendek(sip.sampai)}</span>
        <span
          className={cn(
            "text-xs tabular-nums",
            lewat || b.dihentikan ? "font-medium text-danger-ink" : b.status === "SEGERA" ? "font-medium text-warning-ink" : "text-muted-foreground",
          )}
        >
          {b.dihentikan ? "Tidak berlaku" : sisaWaktu(hariIni, sip.sampai)}
        </span>
      </p>
      {terpakai !== null && !b.dihentikan && (
        <Progress
          value={terpakai}
          max={1}
          aria-hidden
          data-uji="masa"
          className={cn("mt-1.5 h-1", WARNA_MASA[b.status])}
        />
      )}
    </div>
  );
}
