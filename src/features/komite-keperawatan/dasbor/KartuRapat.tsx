import Link from "next/link";
import { ArrowRight, CalendarClock } from "lucide-react";
import { buttonVariants } from "@/components/shadcn/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/shadcn/card";
import { cn } from "@/lib/cn";
import { jarakTarget, rentangJam } from "@/server/modules/komite-keperawatan/komkep.rapat.aturan";
import type { RingkasRapat } from "@/server/modules/komite-keperawatan/komkep.rapat.service";
import { UbinTanggal } from "../rapat/bagian";
import { PATH_RAPAT, tanggalBerhari } from "../rapat/tampilan";
import { TAUTAN } from "./KartuProker";

/** Rapat terdekat dan yang belum beres dari semua tahun. */
export function KartuRapat({ r }: { r: RingkasRapat }) {
  const { berikut: b } = r;
  const angka = [
    { judul: "Rapat perlu hasil", n: r.perluHasil, gawat: false, href: PATH_RAPAT },
    { judul: "Tindak lanjut terlambat", n: r.terlambat, gawat: true, href: `${PATH_RAPAT}?tab=tindak` },
    { judul: "Tindak lanjut berjalan", n: r.berjalan, gawat: false, href: `${PATH_RAPAT}?tab=tindak` },
  ];
  return (
    <Card data-uji="kartu-rapat" className="@container/rapat">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarClock className="size-4 text-teal" aria-hidden />
          <h2>Rapat</h2>
        </CardTitle>
        <CardAction>
          <Link href={PATH_RAPAT} data-slot="button" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "pointer-coarse:h-11")}>
            Buka
            <span className="sr-only"> daftar rapat</span>
            <ArrowRight data-icon="inline-end" aria-hidden />
          </Link>
        </CardAction>
      </CardHeader>
      <CardContent className="grid items-center gap-x-8 gap-y-4 @3xl/rapat:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        {b ? (
          <div className="flex items-start gap-3">
            <UbinTanggal tanggal={b.tanggal} penyelenggara={b.tersamar ? null : b.penyelenggara} redup={b.tersamar} />
            <div className="min-w-0">
              <p className="text-[13px] text-muted-foreground">Rapat berikutnya{jarakTarget(b.tanggal, r.hariIni) && `, ${jarakTarget(b.tanggal, r.hariIni).toLowerCase()}`}</p>
              <p className="leading-snug font-medium wrap-anywhere">
                {b.tersamar ? (
                  "Rapat terbatas"
                ) : (
                  <Link href={`${PATH_RAPAT}/${b.id}`} prefetch={false} className={TAUTAN}>
                    {b.judul}
                  </Link>
                )}
              </p>
              <p className="text-[13px] text-muted-foreground">
                <span className="sr-only">{tanggalBerhari(b.tanggal)}, </span>
                {[`${rentangJam(b)} WITA`, !b.tersamar && b.tempat].filter(Boolean).join(", ")}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-muted-foreground">Belum ada rapat yang dijadwalkan.</p>
        )}
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 @lg/rapat:grid-cols-3">
          {angka.map((a) => (
            <div key={a.judul} data-angka={a.judul} className="flex flex-col">
              <dt className="text-[13px] text-muted-foreground">{a.judul}</dt>
              <dd className={cn("text-xl font-semibold tabular-nums", a.n === 0 && "text-muted-foreground", a.gawat && a.n > 0 && "text-danger-ink")}>
                {a.n > 0 ? (
                  <Link href={a.href} prefetch={false} className={TAUTAN}>
                    {a.n}
                  </Link>
                ) : (
                  a.n
                )}
              </dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}
