"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { BULAN_SINGKAT, NAMA_BULAN } from "@/server/modules/komite-keperawatan/komkep.proker.aturan";

/** `warna` = kelas latar. */
export type SeriBulan = { kunci: string; label: string; warna: string };

/** Batas atas sumbu: kelipatan 2 di atas nilai terbesar, paling kecil 2. */
const puncakSumbu = (maks: number) => Math.max(2, Math.ceil(maks / 2) * 2);

/**
 * Jumlah per bulan selama setahun. `batang` = batang yang berdampingan di tiap bulan, masing-masing
 * bertumpuk dari bawah. Keterangan di atasnya mengikuti sorotan; angka lengkapnya ada di tabel.
 */
export function GrafikBulan({
  judul,
  batang,
  data,
  uraian,
  ringkas,
}: {
  /** Untuk pembaca layar. */
  judul: string;
  batang: SeriBulan[][];
  /** 12 bulan, nilainya menurut `kunci` serinya. */
  data: Record<string, number>[];
  /** Kalimat tiap bulan, tanpa nama bulannya. */
  uraian: string[];
  ringkas: string;
}) {
  const [sorot, setSorot] = useState<number | null>(null);
  const seri = batang.flat();
  const tinggi = (b: SeriBulan[], i: number) => b.reduce((n, s) => n + data[i][s.kunci], 0);
  const sumbu = puncakSumbu(Math.max(...data.flatMap((_, i) => batang.map((b) => tinggi(b, i)))));

  return (
    <figure className="@container/bulan flex min-w-0 flex-1 flex-col gap-3">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-[13px]">
        <span data-uji="keterangan-bulan" className="min-h-[1.5em] text-muted-foreground">
          {sorot === null ? (
            ringkas
          ) : (
            <>
              <span className="font-semibold text-foreground">{NAMA_BULAN[sorot]}</span>: {uraian[sorot]}
            </>
          )}
        </span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground" aria-hidden>
          {seri.map((s) => (
            <span key={s.kunci} className="flex items-center gap-1.5">
              <span className={cn("size-2.5 rounded-[3px]", s.warna)} />
              {s.label}
            </span>
          ))}
        </span>
      </figcaption>

      <div className="relative max-h-72 min-h-40 flex-1" onMouseLeave={() => setSorot(null)}>
        {[0, 0.5, 1].map((f) => (
          <div key={f} className="pointer-events-none absolute inset-x-0 border-t border-border/80" style={{ bottom: `calc(1.25rem + ${f} * (100% - 1.75rem))` }} aria-hidden>
            <span className="absolute -top-2 left-0 bg-card pr-1 text-[10px] leading-4 text-muted-foreground tabular-nums">{f * sumbu}</span>
          </div>
        ))}
        <ol className="absolute inset-0 flex items-stretch pt-2 pl-5" aria-label={judul}>
          {data.map((_, i) => (
            <li
              key={BULAN_SINGKAT[i]}
              data-bulan={i + 1}
              onMouseEnter={() => setSorot(i)}
              onClick={() => setSorot(i)}
              className={cn("flex min-w-0 flex-1 flex-col items-center rounded-sm", sorot === i && "bg-muted")}
            >
              <span className="sr-only">
                {NAMA_BULAN[i]}: {uraian[i]}
              </span>
              <span className="flex min-h-0 w-full flex-1 items-end justify-center gap-0.5 px-px" aria-hidden>
                {batang
                  .map((b) => b.filter((s) => data[i][s.kunci] > 0))
                  .filter((isi) => isi.length > 0)
                  .map((isi) => (
                    <span key={isi[0].kunci} className="flex h-full w-full max-w-3.5 flex-col-reverse gap-0.5">
                      {isi.map((s, k) => (
                        <span key={s.kunci} className={cn("w-full", s.warna, k === isi.length - 1 && "rounded-t-[3px]")} style={{ height: `${(data[i][s.kunci] / sumbu) * 100}%` }} />
                      ))}
                    </span>
                  ))}
              </span>
              <span className="h-5 pt-1 text-[10px] leading-4 text-muted-foreground" aria-hidden>
                <span className="@sm/bulan:hidden">{BULAN_SINGKAT[i].charAt(0)}</span>
                <span className="hidden @sm/bulan:inline">{BULAN_SINGKAT[i]}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>

      <details className="group text-[13px]">
        <summary className="w-fit cursor-pointer rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:py-3">
          Lihat sebagai tabel
        </summary>
        <table className="mt-2 w-full max-w-lg tabular-nums">
          <thead>
            <tr className="border-b text-left text-muted-foreground">
              <th scope="col" className="py-1.5 font-medium">Bulan</th>
              {seri.map((s) => (
                <th key={s.kunci} scope="col" className="py-1.5 pl-2 text-right font-medium">
                  {s.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((d, i) => (
              <tr key={BULAN_SINGKAT[i]} className="border-b last:border-0">
                <th scope="row" className="py-1.5 text-left font-normal">{NAMA_BULAN[i]}</th>
                {seri.map((s) => (
                  <td key={s.kunci} className="py-1.5 text-right">{d[s.kunci]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
