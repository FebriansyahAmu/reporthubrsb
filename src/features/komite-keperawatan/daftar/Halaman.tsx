import type { MouseEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink } from "@/components/shadcn/pagination";
import { deretHalaman } from "./saring";

const TOMBOL = "tabular-nums pointer-coarse:size-11 aria-disabled:pointer-events-none aria-disabled:opacity-40";

/** Nomor halaman sebagai tautan (bisa dibuka di tab baru). Wadah sempit: cukup sebelum/sesudah. */
export function Halaman({
  hal,
  jumlah,
  tautan,
  onPindah,
}: {
  hal: number;
  jumlah: number;
  tautan: (hal: number) => string;
  onPindah: (e: MouseEvent, hal: number) => void;
}) {
  const ke = (h: number) => (h < 1 || h > jumlah ? { "aria-disabled": true } : { href: tautan(h), onClick: (e: MouseEvent) => onPindah(e, h) });
  return (
    <Pagination aria-label="Halaman daftar tenaga" className="mx-0 w-auto">
      <PaginationContent>
        <PaginationItem>
          <PaginationLink size="icon-sm" aria-label="Halaman sebelumnya" className={TOMBOL} {...ke(hal - 1)}>
            <ChevronLeft aria-hidden />
          </PaginationLink>
        </PaginationItem>
        <PaginationItem className="px-1.5 text-[13px] tabular-nums @3xl:hidden">
          {hal} dari {jumlah}
        </PaginationItem>
        {deretHalaman(hal, jumlah).map((h, i) => (
          <PaginationItem key={h ?? `lompat-${i}`} className="@max-3xl:hidden">
            {h === null ? (
              <PaginationEllipsis className="size-7" />
            ) : (
              <PaginationLink size="icon-sm" isActive={h === hal} aria-label={`Halaman ${h}`} className={TOMBOL} {...ke(h)}>
                {h}
              </PaginationLink>
            )}
          </PaginationItem>
        ))}
        <PaginationItem>
          <PaginationLink size="icon-sm" aria-label="Halaman berikutnya" className={TOMBOL} {...ke(hal + 1)}>
            <ChevronRight aria-hidden />
          </PaginationLink>
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}
