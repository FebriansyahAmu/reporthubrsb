import Link from "next/link";
import { ArrowRight, CalendarRange } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { buttonVariants } from "@/components/shadcn/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/shadcn/card";
import { cn } from "@/lib/cn";
import { NAMA_BULAN, persenCapaian, targetTercapai } from "@/server/modules/komite-keperawatan/komkep.proker.aturan";
import type { RingkasProker } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { PATH_PROKER } from "../program-kerja/tampilan";

export const TAUTAN = "rounded-sm underline decoration-border-strong underline-offset-4 outline-none hover:text-primary hover:decoration-current focus-visible:ring-2 focus-visible:ring-ring";

/** Program kerja tahun berjalan di dashboard: capaian dan yang belum beres. Angka saja. */
export function KartuProker({ r }: { r: RingkasProker }) {
  const { tahun, proker, jumlah } = r;
  const href = `${PATH_PROKER}?tahun=${tahun}`;
  const sampai = proker?.capaian.sampai ?? 0;
  const nilai = proker && (sampai > 0 ? proker.capaian.berjalan : proker.capaian.setahun);
  const persen = nilai && persenCapaian(nilai, proker.targetPersen);
  const angka = [
    { judul: "Bulan ini", n: jumlah.bulanIni, gawat: false, href },
    { judul: "Terlewat", n: jumlah.terlewat, gawat: true, href },
    { judul: "Laporan kegiatan", n: jumlah.laporan, gawat: false, href },
    { judul: "Laporan evaluasi", n: jumlah.evaluasi, gawat: false, href: `${href}&tab=evaluasi` },
  ];

  return (
    <Card data-uji="kartu-proker" className="@container/proker">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarRange className="size-4 text-teal" aria-hidden />
          <h2>Program kerja {tahun}</h2>
          {proker && !proker.ditetapkan && <Badge variant="warning">Draf</Badge>}
        </CardTitle>
        <CardDescription>
          {!proker
            ? "Belum dibuat."
            : sampai === 12 || sampai === 0
              ? "Capaian terhadap seluruh jadwal tahun ini."
              : `Capaian jadwal Januari sampai ${NAMA_BULAN[sampai - 1]}.`}
        </CardDescription>
        <CardAction>
          <Link href={href} data-slot="button" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "pointer-coarse:h-11")}>
            Buka
            <span className="sr-only"> program kerja</span>
            <ArrowRight data-icon="inline-end" aria-hidden />
          </Link>
        </CardAction>
      </CardHeader>
      {proker && nilai && (
        <CardContent className="grid items-center gap-x-8 gap-y-4 @3xl/proker:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <div>
            <p className="flex items-baseline gap-2">
              <span className="text-2xl font-semibold tracking-tight tabular-nums">{persen === null ? "–" : `${persen}%`}</span>
              <span className="text-muted-foreground tabular-nums">
                {nilai.terlaksana} dari {nilai.jumlah} jadwal
                {persen !== null && nilai.terlaksana > 0 && (targetTercapai(nilai, proker.targetPersen) ? ", target tercapai" : `, target ${proker.targetPersen}%`)}
              </span>
            </p>
            <div className="relative mt-2 h-2.5" aria-hidden>
              <div className="h-full overflow-hidden rounded-full bg-teal-soft">
                <div className="h-full rounded-full bg-teal" style={{ width: `${nilai.jumlah > 0 ? (nilai.terlaksana / nilai.jumlah) * 100 : 0}%` }} />
              </div>
              <span className="absolute -inset-y-1 border-l-2 border-dotted border-foreground/55" style={{ left: `${proker.targetPersen}%` }} />
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 @lg/proker:grid-cols-4">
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
      )}
      {r.tahunLalu > 0 && (
        <CardContent>
          <p className="text-[13px] text-muted-foreground">
            Masih ada {r.tahunLalu} yang belum beres di{" "}
            <Link href={`${PATH_PROKER}?tahun=${tahun - 1}`} prefetch={false} className={cn(TAUTAN, "text-foreground")}>
              program kerja {tahun - 1}
            </Link>
            .
          </p>
        </CardContent>
      )}
    </Card>
  );
}
