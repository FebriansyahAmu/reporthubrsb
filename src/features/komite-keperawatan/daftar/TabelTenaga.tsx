import Link from "next/link";
import { ArrowRight, ChevronRight, CircleAlert } from "lucide-react";
import { buttonVariants } from "@/components/shadcn/button";
import { Card } from "@/components/shadcn/card";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/shadcn/table";
import { Sorot } from "@/features/form-rm/daftar-pasien/bagian";
import { cn } from "@/lib/cn";
import { STATUS_KERJA, TAHAP_PROSES } from "@/server/modules/komite-keperawatan/komkep.constants";
import type { BarisTenaga } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { LencanaStatus, TandaTanpaSip } from "../bagian";
import { sisaWaktu, tanggalPendek } from "../tampilan";
import { PATH_TENAGA } from "./saring";

/** Sel di susunan bertumpuk: label kolom disisipkan lewat `data-label`. */
const SEL = cn(
  "py-2.5 align-top whitespace-normal",
  "@max-2xl:flex @max-2xl:items-start @max-2xl:gap-3 @max-2xl:px-0 @max-2xl:py-1",
  "@max-2xl:before:w-16 @max-2xl:before:shrink-0 @max-2xl:before:text-[13px] @max-2xl:before:text-muted-foreground @max-2xl:before:content-[attr(data-label)]",
);
/** Isi dua baris pada tabel; sebaris di susunan bertumpuk. */
const DUA_BARIS = "min-w-0 @max-2xl:flex @max-2xl:flex-wrap @max-2xl:items-baseline @max-2xl:gap-x-2";
const KEPALA = "text-xs text-muted-foreground";

/**
 * Tabel tenaga. Wadah < 42rem → tiap orang menjadi blok bertumpuk berlabel, sehingga
 * tidak pernah perlu digeser mendatar, dan seluruh bloknya bisa diketuk.
 */
export function TabelTenaga({ baris, kunci, hariIni }: { baris: BarisTenaga[]; kunci: string; hariIni: string }) {
  return (
    <Card className="@container gap-0 py-0">
      <Table className="@max-2xl:block">
        <TableCaption className="sr-only">Tenaga keperawatan, unit, masa berlaku SIP, dan status kredensialingnya</TableCaption>
        <TableHeader className="bg-muted/50 @max-2xl:hidden">
          <TableRow className="hover:bg-transparent">
            <TableHead scope="col" className={cn(KEPALA, "w-[34%] pl-4")}>Nama</TableHead>
            <TableHead scope="col" className={cn(KEPALA, "w-[17%]")}>Unit</TableHead>
            <TableHead scope="col" className={cn(KEPALA, "w-[22%]")}>SIP</TableHead>
            <TableHead scope="col" className={KEPALA}>Status</TableHead>
            <TableHead scope="col" className="w-px pr-4">
              <span className="sr-only">Detail</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="@max-2xl:block">
          {baris.map((b) => (
            <Baris key={b.id} b={b} kunci={kunci} hariIni={hariIni} />
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

function Baris({ b, kunci, hariIni }: { b: BarisTenaga; kunci: string; hariIni: string }) {
  const href = `${PATH_TENAGA}/${b.id}`;
  return (
    <TableRow data-tenaga={b.id} className="@max-2xl:relative @max-2xl:block @max-2xl:py-3 @max-2xl:pr-10 @max-2xl:pl-4">
      <TableHead
        scope="row"
        className="h-auto py-2.5 pl-4 align-top whitespace-normal @max-2xl:block @max-2xl:px-0 @max-2xl:pt-0 @max-2xl:pb-1.5"
      >
        <Link
          href={href}
          prefetch={false}
          className={cn(
            "rounded-sm font-semibold wrap-break-word outline-none hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring",
            // Hanya di susunan bertumpuk: di sana <tr> adalah blok biasa, jadi `relative`-nya pasti berlaku.
            "@max-2xl:after:absolute @max-2xl:after:inset-0",
          )}
        >
          <Sorot teks={b.nama} kunci={kunci} />
        </Link>
        <ChevronRight className="absolute top-1/2 right-3 hidden size-4 -translate-y-1/2 text-fg-subtle @max-2xl:block" aria-hidden />
        <span className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[13px] font-normal text-muted-foreground">
          {b.jabatan && <span>{b.jabatan}</span>}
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
        </span>
      </TableHead>
      <TableCell data-label="Unit" className={SEL}>
        <div className={DUA_BARIS}>
          <p className={cn("wrap-break-word", !b.unit && "text-muted-foreground")}>{b.unit?.nama ?? "Belum ditempatkan"}</p>
          {b.rangkap && <p className="text-[13px] text-muted-foreground">Merangkap {b.rangkap.nama}</p>}
        </div>
      </TableCell>
      <TableCell data-label="SIP" className={SEL}>
        <div className={DUA_BARIS}>
          {b.sip ? (
            <>
              <p className="tabular-nums">{tanggalPendek(b.sip.sampai)}</p>
              <p
                className={cn(
                  "text-[13px] tabular-nums",
                  b.sip.sampai < hariIni ? "text-danger-ink" : b.status === "SEGERA" ? "text-warning-ink" : "text-muted-foreground",
                )}
              >
                {sisaWaktu(hariIni, b.sip.sampai)}
              </p>
            </>
          ) : (
            <p className="text-muted-foreground">Belum ada</p>
          )}
        </div>
      </TableCell>
      <TableCell data-label="Status" className={SEL}>
        <div className="min-w-0 space-y-1">
          <LencanaStatus status={b.status} />
          {b.status === "TIDAK_BERTUGAS" && <p className="text-[13px] text-muted-foreground">{STATUS_KERJA[b.statusKerja]}</p>}
          {b.tahap && b.tahap !== "BELUM_DIRINCI" ? (
            <p className="text-[13px] text-muted-foreground">Diurus: {TAHAP_PROSES[b.tahap]}</p>
          ) : (
            // "Dalam pengurusan" sudah mengatakannya.
            b.tahap && b.status !== "PENGURUSAN" && <p className="text-[13px] text-muted-foreground">Sedang diurus</p>
          )}
          {b.melayaniTanpaSip && <TandaTanpaSip />}
        </div>
      </TableCell>
      <TableCell className="py-2.5 pr-4 text-right align-top @max-2xl:hidden">
        <Link
          href={href}
          prefetch={false}
          data-slot="button"
          className={cn(buttonVariants({ variant: "outline", size: "sm" }), "pointer-coarse:h-11 pointer-coarse:px-4")}
        >
          Detail
          <span className="sr-only"> {b.nama}</span>
          <ArrowRight data-icon="inline-end" aria-hidden />
        </Link>
      </TableCell>
    </TableRow>
  );
}
