import Link from "next/link";
import { ArrowRight, Clock, DoorOpen } from "lucide-react";
import { buttonVariants } from "@/components/shadcn/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/shadcn/card";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import type { FormRmPatient } from "@/server/modules/form-rm/form-rm.types";
import { BadgeDirawat, BadgeLayanan, Sorot } from "./bagian";
import { BadgeKelengkapan, DaftarForm, formTampil, SegmenWajib } from "./Kelengkapan";

/**
 * Kartu satu pasien. Nama = tautan utama yang area kliknya direntangkan ke
 * seluruh kartu; tombol kecil di kaki menyebut aksinya.
 */
export function KartuPasien({ p, kunci }: { p: FormRmPatient; kunci: string }) {
  const href = `/form-rm/pasien/${p.nopen}`;
  const formulir = formTampil(p.kelengkapan);
  return (
    <article className="h-full">
      <Card
        size="sm"
        className={cn(
          "relative h-full shadow-xs transition-shadow",
          "has-[a[data-utama]:hover]:shadow-sm has-[a[data-utama]:hover]:ring-primary/40",
          "has-[a[data-utama]:focus-visible]:ring-2 has-[a[data-utama]:focus-visible]:ring-ring",
        )}
      >
        <CardHeader>
          <CardTitle className="min-w-0 font-semibold">
            <h3>
              <Link
                href={href}
                prefetch={false}
                data-utama
                className="line-clamp-2 outline-none wrap-break-word after:absolute after:inset-0 hover:text-primary"
              >
                <Sorot teks={p.nama} kunci={kunci} />
              </Link>
            </h3>
          </CardTitle>
          <CardDescription className="text-xs">
            <span className="tabular-nums">
              RM <Sorot teks={p.norm} kunci={kunci} />
            </span>
            {`, ${p.jenisKelamin}`}
            {p.umur && `, ${p.umur}`}
          </CardDescription>
          <CardAction>
            <BadgeDirawat dirawat={p.dirawat} menunggu={p.menunggu} />
          </CardAction>
        </CardHeader>

        <CardContent className="flex flex-1 flex-col gap-3">
          <dl className="space-y-1.5 text-[13px]">
            <div className="flex items-start gap-2">
              <dt className="mt-0.5">
                <DoorOpen className="size-3.5 text-fg-subtle" aria-hidden />
                <span className="sr-only">Ruang</span>
              </dt>
              <dd className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
                <span className="min-w-0 wrap-break-word">
                  <Sorot teks={p.ruang} kunci={kunci} />
                </span>
                <BadgeLayanan jenis={p.jenis} />
              </dd>
            </div>
            <div className="flex items-start gap-2 text-muted-foreground">
              <dt className="mt-0.5">
                <Clock className="size-3.5 text-fg-subtle" aria-hidden />
                <span className="sr-only">{p.menunggu ? "Terdaftar" : "Masuk"}</span>
              </dt>
              <dd className="tabular-nums">{formatDateTime(p.masuk)}</dd>
            </div>
          </dl>

          <div className="mt-auto space-y-2">
            <SegmenWajib k={p.kelengkapan} />
            {formulir.length > 0 ? (
              <DaftarForm formulir={formulir} />
            ) : (
              <p className="text-xs text-muted-foreground">Belum ada formulir yang diisi.</p>
            )}
          </div>
        </CardContent>

        <CardFooter className="justify-between gap-2 py-2!">
          <BadgeKelengkapan k={p.kelengkapan} />
          <Link
            href={href}
            prefetch={false}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "relative z-1 pointer-coarse:h-9")}
          >
            {p.kelengkapan.lengkap ? "Lihat" : "Isi form"}
            <span className="sr-only"> {p.nama}</span>
            <ArrowRight data-icon="inline-end" aria-hidden />
          </Link>
        </CardFooter>
      </Card>
    </article>
  );
}
