import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/shadcn/button";
import { Card } from "@/components/shadcn/card";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/shadcn/table";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import type { FormRmPatient } from "@/server/modules/form-rm/form-rm.types";
import { BadgeDirawat, BadgeLayanan, Sorot } from "./bagian";
import { BadgeKelengkapan, DaftarForm, formTampil } from "./Kelengkapan";

/** Sel di susunan bertumpuk: label kolom disisipkan lewat `data-label`. */
const SEL = cn(
  "whitespace-normal align-top",
  "@max-3xl:flex @max-3xl:items-start @max-3xl:gap-3 @max-3xl:px-0 @max-3xl:py-1",
  "@max-3xl:before:w-20 @max-3xl:before:shrink-0 @max-3xl:before:pt-0.5 @max-3xl:before:text-xs @max-3xl:before:text-muted-foreground @max-3xl:before:content-[attr(data-label)]",
);

/** Isi sel: teks lalu badge di bawahnya; sebaris di susunan bertumpuk. */
const ISI = "min-w-0 space-y-1 @max-3xl:flex @max-3xl:flex-wrap @max-3xl:items-center @max-3xl:gap-x-2 @max-3xl:gap-y-1 @max-3xl:space-y-0";

/**
 * Tabel pasien. Wadah < 48rem (ponsel, tablet dengan menu samping) → tiap baris
 * menjadi blok bertumpuk berlabel, sehingga tak pernah perlu digeser mendatar.
 */
export function TabelPasien({ items, kunci }: { items: FormRmPatient[]; kunci: string }) {
  return (
    <Card className="@container gap-0 py-0 shadow-xs">
      <Table className="@max-3xl:block">
        <TableCaption className="sr-only">Pasien dan kelengkapan formulir rekam medisnya</TableCaption>
        <TableHeader className="bg-muted/50 @max-3xl:hidden">
          <TableRow className="hover:bg-transparent">
            <TableHead scope="col" className="w-[27%] pl-4 text-xs text-muted-foreground">Pasien</TableHead>
            <TableHead scope="col" className="w-[20%] text-xs text-muted-foreground">Ruang</TableHead>
            <TableHead scope="col" className="w-[15%] text-xs text-muted-foreground">Masuk</TableHead>
            <TableHead scope="col" className="text-xs text-muted-foreground">Kelengkapan</TableHead>
            <TableHead scope="col" className="w-px pr-4">
              <span className="sr-only">Aksi</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="@max-3xl:block">
          {items.map((p) => {
            const href = `/form-rm/pasien/${p.nopen}`;
            return (
              <TableRow key={p.nopen} className="@max-3xl:block @max-3xl:px-4 @max-3xl:py-3">
                <TableHead
                  scope="row"
                  className="h-auto py-2.5 pl-4 align-top whitespace-normal @max-3xl:block @max-3xl:px-0 @max-3xl:pt-0 @max-3xl:pb-1.5"
                >
                  <Link
                    href={href}
                    prefetch={false}
                    className="rounded-sm font-semibold wrap-break-word outline-none hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Sorot teks={p.nama} kunci={kunci} />
                  </Link>
                  <span className="block text-xs font-normal text-muted-foreground">
                    <span className="tabular-nums">
                      RM <Sorot teks={p.norm} kunci={kunci} />
                    </span>
                    {`, ${p.jenisKelamin}`}
                    {p.umur && `, ${p.umur}`}
                  </span>
                </TableHead>
                <TableCell data-label="Ruang" className={cn(SEL, "py-2.5")}>
                  <div className={ISI}>
                    <p className="wrap-break-word">
                      <Sorot teks={p.ruang} kunci={kunci} />
                    </p>
                    <BadgeLayanan jenis={p.jenis} />
                  </div>
                </TableCell>
                <TableCell data-label={p.menunggu ? "Terdaftar" : "Masuk"} className={cn(SEL, "py-2.5")}>
                  <div className={ISI}>
                    <p className="text-[13px] tabular-nums">{formatDateTime(p.masuk)}</p>
                    <BadgeDirawat dirawat={p.dirawat} menunggu={p.menunggu} />
                  </div>
                </TableCell>
                <TableCell data-label="Formulir" className={cn(SEL, "py-2.5")}>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <BadgeKelengkapan k={p.kelengkapan} />
                    <DaftarForm formulir={formTampil(p.kelengkapan)} />
                  </div>
                </TableCell>
                <TableCell className="py-2.5 pr-4 text-right align-top @max-3xl:block @max-3xl:px-0 @max-3xl:pt-2 @max-3xl:pb-0">
                  <Link
                    href={href}
                    prefetch={false}
                    className={cn(buttonVariants({ variant: "outline", size: "sm" }), "pointer-coarse:h-9")}
                  >
                    {p.kelengkapan.lengkap ? "Lihat" : "Isi form"}
                    <span className="sr-only"> {p.nama}</span>
                    <ArrowRight data-icon="inline-end" aria-hidden />
                  </Link>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Card>
  );
}
