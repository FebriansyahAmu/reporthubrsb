import type { MouseEvent, ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink } from "@/components/shadcn/pagination";
import { deretHalaman } from "./saring";

const TOMBOL = "tabular-nums pointer-coarse:size-11 aria-disabled:pointer-events-none aria-disabled:opacity-40";

/** Nomor halaman. Wadah sempit: cukup sebelum/sesudah. */
export function Halaman({
  hal,
  jumlah,
  label = "Halaman daftar tenaga",
  tautan,
  onPindah,
}: {
  hal: number;
  jumlah: number;
  label?: string;
  /** Alamat tiap halaman, supaya bisa dibuka di tab baru. Tanpa ini nomornya berupa tombol. */
  tautan?: (hal: number) => string;
  onPindah: (e: MouseEvent, hal: number) => void;
}) {
  const ke = (h: number, nama: string, isi: ReactNode) => {
    const ada = h >= 1 && h <= jumlah;
    const sifat = { size: "icon-sm", className: TOMBOL, "aria-label": nama, ...(ada ? { onClick: (e: MouseEvent) => onPindah(e, h) } : { "aria-disabled": true }) } as const;
    return tautan ? (
      <PaginationLink {...sifat} isActive={h === hal} href={ada ? tautan(h) : undefined}>
        {isi}
      </PaginationLink>
    ) : (
      <Button {...sifat} variant={h === hal ? "outline" : "ghost"} aria-current={h === hal ? "page" : undefined}>
        {isi}
      </Button>
    );
  };
  return (
    <Pagination aria-label={label} className="mx-0 w-auto">
      <PaginationContent>
        <PaginationItem>{ke(hal - 1, "Halaman sebelumnya", <ChevronLeft aria-hidden />)}</PaginationItem>
        <PaginationItem className="px-1.5 text-[13px] tabular-nums @3xl:hidden">
          {hal} dari {jumlah}
        </PaginationItem>
        {deretHalaman(hal, jumlah).map((h, i) => (
          <PaginationItem key={h ?? `lompat-${i}`} className="@max-3xl:hidden">
            {h === null ? <PaginationEllipsis className="size-7" /> : ke(h, `Halaman ${h}`, h)}
          </PaginationItem>
        ))}
        <PaginationItem>{ke(hal + 1, "Halaman berikutnya", <ChevronRight aria-hidden />)}</PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}
