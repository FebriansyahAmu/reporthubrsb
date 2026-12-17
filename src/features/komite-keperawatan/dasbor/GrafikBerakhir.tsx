"use client";

import { useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { MONTHS_ID } from "@/server/modules/rl41/rl41.constants";

export type BulanBerakhir = { bulan: string; dalamAmbang: number; kemudian: number };

const namaBulan = (m: string) => `${MONTHS_ID[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
const jumlah = (b: BulanBerakhir) => b.dalamAmbang + b.kemudian;
/** Batas atas sumbu: kelipatan 2 di atas nilai terbesar, paling kecil 4. */
const puncakSumbu = (maks: number) => Math.max(4, Math.ceil(maks / 2) * 2);

/**
 * SIP berakhir per bulan (24 bulan), bertumpuk: bagian bawah = jatuh dalam ambang
 * "Segera berakhir" (oranye), atas = sesudahnya (biru). `tautan` (bulan → alamat) membuat
 * setiap bulan berisi bisa dibuka ke daftar tenaga. Keterangan di atas mengikuti
 * sorotan/fokus; angka lengkap ada di tabel.
 */
export function GrafikBerakhir({
  bulan,
  ambangBulan,
  tautan,
  besar = false,
  tabel = true,
}: {
  bulan: BulanBerakhir[];
  ambangBulan: number;
  tautan?: Record<string, string> | null;
  besar?: boolean;
  tabel?: boolean;
}) {
  const [sorot, setSorot] = useState<string | null>(null);
  const total = bulan.reduce((s, b) => s + jumlah(b), 0);
  const maks = Math.max(...bulan.map(jumlah));
  const sumbu = puncakSumbu(maks);
  // Bisa beberapa bulan sama-sama terbanyak: sebut semuanya (paling banyak tiga).
  const puncak = bulan.filter((b) => jumlah(b) === maks);
  const b = sorot ? bulan.find((x) => x.bulan === sorot) : null;

  return (
    <figure className="@container/grafik flex min-w-0 flex-col gap-3">
      <figcaption className={cn("flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1", besar ? "text-[clamp(1rem,1.6cqi,1.5rem)]" : "text-sm")}>
        <span data-uji="keterangan-grafik" className="min-h-[1.5em] text-muted-foreground">
          {b ? (
            <>
              <span className="font-semibold text-foreground">{namaBulan(b.bulan)}</span>: {jumlah(b)} SIP berakhir
              {b.dalamAmbang > 0 && b.kemudian > 0 && `, ${b.dalamAmbang} di antaranya dalam ${ambangBulan} bulan`}
            </>
          ) : total > 0 ? (
            <>
              {total} SIP berakhir dalam 24 bulan; terbanyak {maks} SIP pada{" "}
              <span className="font-semibold text-foreground">
                {puncak.length <= 3 ? puncak.map((x) => namaBulan(x.bulan)).join(", ") : `${puncak.length} bulan`}
              </span>
            </>
          ) : (
            "Tidak ada SIP yang berakhir dalam 24 bulan."
          )}
        </span>
        <span className="flex items-center gap-3 text-muted-foreground" aria-hidden>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px] bg-warning" />
            Dalam {ambangBulan} bulan
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px] bg-primary" />
            Sesudahnya
          </span>
        </span>
      </figcaption>

      <div className={cn("relative", besar ? "h-[clamp(10rem,min(40cqi,42cqh),26rem)]" : "h-44")} onMouseLeave={() => setSorot(null)}>
        {/* Garis bantu resesif di 0, separuh, dan puncak sumbu. */}
        {[0, 0.5, 1].map((f) => (
          <div key={f} className="pointer-events-none absolute inset-x-0 border-t border-border/70" style={{ bottom: `calc(1.5rem + ${f} * (100% - 1.5rem))` }} aria-hidden>
            <span className={cn("absolute -top-2.5 left-0 bg-card pr-1 text-muted-foreground tabular-nums", besar ? "text-sm" : "text-[10px]")}>{f * sumbu}</span>
          </div>
        ))}
        <ol className="absolute inset-0 flex items-stretch gap-px pl-6 @md/grafik:gap-0.5" aria-label={`SIP berakhir per bulan, ${namaBulan(bulan[0].bulan)} sampai ${namaBulan(bulan.at(-1)!.bulan)}`}>
          {bulan.map((x, i) => {
            const n = jumlah(x);
            const label = `${namaBulan(x.bulan)}: ${n} SIP berakhir${x.dalamAmbang > 0 ? `, ${x.dalamAmbang} dalam ${ambangBulan} bulan` : ""}`;
            const isi = (
              <>
                <span className="flex w-full max-w-6 flex-1 flex-col-reverse gap-0.5" aria-hidden>
                  {x.dalamAmbang > 0 && (
                    <span className={cn("w-full bg-warning", x.kemudian === 0 && "rounded-t-[4px]")} style={{ height: `${(x.dalamAmbang / sumbu) * 100}%` }} />
                  )}
                  {x.kemudian > 0 && <span className="w-full rounded-t-[4px] bg-primary" style={{ height: `${(x.kemudian / sumbu) * 100}%` }} />}
                </span>
                <span className={cn("flex h-6 shrink-0 flex-col items-center leading-none text-muted-foreground", besar ? "text-sm" : "text-[10px]")} aria-hidden>
                  {/* Di ruang sempit hanya awal tahun yang berlabel: 24 inisial tidak muat. */}
                  <span className={cn("pt-1", i > 0 && !x.bulan.endsWith("-01") && "@max-md/grafik:invisible")}>
                    {MONTHS_ID[Number(x.bulan.slice(5, 7)) - 1].charAt(0)}
                  </span>
                  {(i === 0 || x.bulan.endsWith("-01")) && <span className="pt-0.5 font-medium text-foreground">{x.bulan.slice(2, 4)}</span>}
                </span>
              </>
            );
            const kelas = cn(
              "flex h-full flex-1 flex-col items-center rounded-sm outline-none",
              sorot === x.bulan && "bg-muted",
              i > 0 && x.bulan.endsWith("-01") && "border-l border-dashed border-border-strong",
            );
            const href = n > 0 ? tautan?.[x.bulan] : undefined;
            return (
              <li key={x.bulan} className="flex min-w-0 flex-1" onMouseEnter={() => setSorot(x.bulan)}>
                {href ? (
                  <Link
                    href={href}
                    prefetch={false}
                    aria-label={`${label}. Lihat orangnya`}
                    onFocus={() => setSorot(x.bulan)}
                    onBlur={() => setSorot(null)}
                    className={cn(kelas, "focus-visible:ring-2 focus-visible:ring-ring")}
                  >
                    {isi}
                  </Link>
                ) : (
                  <span className={kelas}>
                    <span className="sr-only">{label}</span>
                    {isi}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>

      {tabel && (
        <details className="group text-sm">
          <summary className="w-fit cursor-pointer rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:py-3">
            Lihat sebagai tabel
          </summary>
          <table className="mt-2 w-full max-w-md text-sm tabular-nums">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th scope="col" className="py-1.5 font-medium">Bulan</th>
                <th scope="col" className="py-1.5 text-right font-medium">Dalam {ambangBulan} bulan</th>
                <th scope="col" className="py-1.5 text-right font-medium">Sesudahnya</th>
                <th scope="col" className="py-1.5 text-right font-medium">Jumlah</th>
              </tr>
            </thead>
            <tbody>
              {bulan.filter((x) => jumlah(x) > 0).map((x) => (
                <tr key={x.bulan} className="border-b last:border-0">
                  <th scope="row" className="py-1.5 text-left font-normal">{namaBulan(x.bulan)}</th>
                  <td className="py-1.5 text-right">{x.dalamAmbang}</td>
                  <td className="py-1.5 text-right">{x.kemudian}</td>
                  <td className="py-1.5 text-right font-semibold">{jumlah(x)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </figure>
  );
}
