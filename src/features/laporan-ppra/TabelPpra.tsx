import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { PaginationEllipsis } from "@/components/shadcn/pagination";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shadcn/table";
import { deretHalaman } from "@/features/komite-keperawatan/daftar/saring";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import type { LayananPpra } from "@/server/modules/ppra/ppra.constants";
import { masihDirawat } from "@/server/modules/ppra/ppra.dokumen";
import type { BarisPpra } from "@/server/modules/ppra/ppra.types";
import { asalResep, jam, rentangTgl, tgl } from "./tampilan";

/** Titik penanda layanan (warna grafik aplikasi); namanya selalu tertulis di sebelahnya. */
const TITIK: Record<LayananPpra | "lain", string> = { rj: "bg-chart-rj", igd: "bg-chart-igd", ri: "bg-chart-ri", lain: "bg-muted-foreground" };

/** Sel di susunan bertumpuk (wadah < 56rem): label kolom disisipkan lewat `data-label`. */
const SEL = cn(
  "py-3 align-top whitespace-normal",
  "@max-4xl:flex @max-4xl:gap-3 @max-4xl:px-0 @max-4xl:py-1",
  "@max-4xl:before:w-20 @max-4xl:before:shrink-0 @max-4xl:before:text-xs @max-4xl:before:leading-5 @max-4xl:before:text-muted-foreground @max-4xl:before:content-[attr(data-label)]",
);
const KEPALA = "h-9 text-xs text-muted-foreground";

/**
 * Kolom format PPRA, dipasangkan supaya muat tanpa digeser: tanggal resep, obat, dosis + aturan
 * pakai, pasien + No RM, DPJP, diagnosa + tindakan, dan rawat inap (masuk, keluar, LOS). Urutan aslinya ada di Excel.
 */
export function TabelPpra({ baris, mulai, idJudul }: { baris: BarisPpra[]; mulai: number; idJudul: string }) {
  return (
    <Table aria-labelledby={idJudul} className="@max-4xl:block @4xl:table-fixed">
      <TableHeader className="@max-4xl:hidden">
        <TableRow className="bg-muted/60 hover:bg-muted/60">
          <TableHead scope="col" className={cn(KEPALA, "w-11 pl-3 text-right")}>
            No
          </TableHead>
          <TableHead scope="col" className={cn(KEPALA, "w-25 pl-3")}>
            Tgl resep
          </TableHead>
          <TableHead scope="col" className={cn(KEPALA, "w-[15%]")}>
            Antibiotik
          </TableHead>
          <TableHead scope="col" className={cn(KEPALA, "w-[12%] leading-tight whitespace-normal")}>
            Dosis, aturan pakai
          </TableHead>
          <TableHead scope="col" className={KEPALA}>
            Pasien
          </TableHead>
          <TableHead scope="col" className={KEPALA}>
            DPJP
          </TableHead>
          <TableHead scope="col" className={cn(KEPALA, "w-[21%]")}>
            Diagnosa dan tindakan
          </TableHead>
          <TableHead scope="col" className={cn(KEPALA, "w-38 pr-4")}>
            Rawat inap
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="@max-4xl:block">
        {baris.map((b, i) => (
          <TableRow key={b.id} data-baris={b.id} className="@max-4xl:block @max-4xl:px-4 @max-4xl:py-3">
            <TableCell className="py-3 pl-3 text-right align-top text-muted-foreground tabular-nums @max-4xl:hidden">{formatNumber(mulai + i)}</TableCell>
            <TableCell data-label="Tgl resep" className={cn(SEL, "tabular-nums @4xl:pl-3")}>
              <Isi>
                {tgl(b.tanggal)}
                <Bawah className="@max-4xl:ml-2 @max-4xl:inline">{jam(b.tanggal)}</Bawah>
              </Isi>
            </TableCell>
            <TableCell data-label="Antibiotik" className={SEL}>
              <Isi>
                <span className="font-medium">{b.obat}</span>
                <Bawah className="flex items-baseline gap-1.5">
                  <span className={cn("size-1.5 shrink-0 -translate-y-px rounded-full", TITIK[b.layanan ?? "lain"])} aria-hidden />
                  <span className="min-w-0">{asalResep(b)}</span>
                </Bawah>
              </Isi>
            </TableCell>
            <TableCell data-label="Dosis" className={SEL}>
              <Isi>
                {b.dosis || <Kosong>Tidak ditulis</Kosong>}
                {b.aturanPakai && <Bawah>{b.aturanPakai}</Bawah>}
              </Isi>
            </TableCell>
            <TableCell data-label="Pasien" className={SEL}>
              <Isi>
                <span className="font-medium">{b.pasien || "Tanpa nama"}</span>
                <Bawah className="tabular-nums">RM {b.norm}</Bawah>
              </Isi>
            </TableCell>
            <TableCell data-label="DPJP" className={SEL}>
              <Isi>{b.dpjp || <Kosong>Tidak tercatat</Kosong>}</Isi>
            </TableCell>
            <TableCell data-label="Diagnosa" className={SEL}>
              <Isi>
                <Daftar xs={b.diagnosa} kosong="Belum dicatat" />
                {b.tindakan.length > 0 && (
                  <Bawah className="mt-1.5">
                    <span className="font-medium text-foreground">Tindakan</span>
                    <Daftar xs={b.tindakan} />
                  </Bawah>
                )}
              </Isi>
            </TableCell>
            <TableCell data-label="Rawat inap" className={cn(SEL, "tabular-nums @4xl:pr-4")}>
              <Isi>
                <MasaRawat b={b} />
              </Isi>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

const Isi = ({ children }: { children: ReactNode }) => <div className="min-w-0 flex-1 wrap-anywhere">{children}</div>;
const Bawah = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cn("mt-0.5 text-xs text-muted-foreground", className)}>{children}</div>;
const Kosong = ({ children }: { children: ReactNode }) => <span className="text-muted-foreground">{children}</span>;

function Daftar({ xs, kosong }: { xs: string[]; kosong?: string }) {
  if (xs.length === 0) return kosong ? <Kosong>{kosong}</Kosong> : null;
  return (
    <ul className="space-y-0.5">
      {xs.map((x) => (
        <li key={x}>{x}</li>
      ))}
    </ul>
  );
}

function MasaRawat({ b }: { b: BarisPpra }) {
  if (!b.masuk) return <Kosong>{b.layanan === "ri" ? "Tidak tercatat" : "Tidak dirawat inap"}</Kosong>;
  if (masihDirawat(b)) {
    return (
      <>
        <Badge variant="info">Masih dirawat</Badge>
        <Bawah>sejak {tgl(b.masuk)}</Bawah>
      </>
    );
  }
  return (
    <>
      <span className="font-medium">{formatNumber(b.los)} hari</span>
      <Bawah>{rentangTgl(b.masuk, b.keluar!)}</Bawah>
    </>
  );
}

/** Nomor halaman; wadah sempit cukup sebelum/sesudah. */
export function Halaman({ ke, ukuran, jumlah, total, onPindah }: { ke: number; ukuran: number; jumlah: number; total: number; onPindah: (ke: number) => void }) {
  const awal = (ke - 1) * ukuran + 1;
  const panah = (h: number, label: string, Ikon: typeof ChevronLeft) => (
    <Button variant="ghost" size="icon-sm" aria-label={label} className="pointer-coarse:size-11" disabled={h < 1 || h > jumlah} onClick={() => onPindah(h)}>
      <Ikon aria-hidden />
    </Button>
  );
  return (
    <nav aria-label="Halaman resep" className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5">
      <p className="text-[13px] text-muted-foreground tabular-nums">
        {formatNumber(awal)}–{formatNumber(Math.min(total, awal + ukuran - 1))} dari {formatNumber(total)}
      </p>
      {jumlah > 1 && (
        <div className="flex items-center gap-0.5">
          {panah(ke - 1, "Halaman sebelumnya", ChevronLeft)}
          <span className="px-1.5 text-[13px] tabular-nums @3xl:hidden">
            {formatNumber(ke)} dari {formatNumber(jumlah)}
          </span>
          {deretHalaman(ke, jumlah).map((h, i) =>
            h === null ? (
              <PaginationEllipsis key={`lompat-${i}`} className="size-7 @max-3xl:hidden" />
            ) : (
              <Button
                key={h}
                variant={h === ke ? "outline" : "ghost"}
                size="icon-sm"
                aria-label={`Halaman ${h}`}
                aria-current={h === ke ? "page" : undefined}
                className="tabular-nums @max-3xl:hidden pointer-coarse:size-11"
                onClick={() => h !== ke && onPindah(h)}
              >
                {h}
              </Button>
            ),
          )}
          {panah(ke + 1, "Halaman berikutnya", ChevronRight)}
        </div>
      )}
    </nav>
  );
}
