import type { ReactNode } from "react";
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "@/components/shadcn/card";
import { cn } from "@/lib/cn";

/** Satu kartu di halaman rapat: judul, keterangan, dan tombolnya di kanan. */
export function KartuBagian({
  judul,
  keterangan,
  aksi,
  uji,
  className,
  children,
}: {
  judul: string;
  keterangan?: ReactNode;
  aksi?: ReactNode;
  uji: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Card data-uji={uji} className={cn("@container gap-3", className)}>
      <CardHeader>
        <CardTitle>
          <h2>{judul}</h2>
        </CardTitle>
        {keterangan && <CardDescription>{keterangan}</CardDescription>}
        {aksi && <CardAction>{aksi}</CardAction>}
      </CardHeader>
      {children}
    </Card>
  );
}
