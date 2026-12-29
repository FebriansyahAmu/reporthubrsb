import type { ReactNode } from "react";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/shadcn/card";

/** Potongan yang dipakai semua bagian halaman detail. */

export function Bagian({ judul, tanda, aksi, children, uji, id }: { judul: string; /** Di samping judul. */ tanda?: ReactNode; aksi?: ReactNode; children: ReactNode; uji: string; id?: string }) {
  return (
    <Card id={id} data-uji={uji}>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h2>{judul}</h2>
          {tanda}
        </CardTitle>
        {aksi && <CardAction>{aksi}</CardAction>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export const Kosong = ({ children }: { children: ReactNode }) => <p className="text-muted-foreground">{children}</p>;

/** Baris label–isi; isi kosong ditulis terang-terangan. */
export function Rinci({ label, children, className }: { label: string; children?: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <dt className="text-[13px] text-muted-foreground">{label}</dt>
      <dd className="wrap-break-word">{children || <span className="text-muted-foreground">Belum diisi</span>}</dd>
    </div>
  );
}
