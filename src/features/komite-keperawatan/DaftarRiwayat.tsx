"use client";

import { useEffect, useState } from "react";
import { ArrowRight, RotateCcw } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { Skeleton } from "@/components/shadcn/skeleton";
import { apiGet, pesanGalat } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import type { RiwayatTampil } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { waktuWita } from "./tampilan";

/** Riwayat perubahan, diambil saat dibuka. `url` = API yang mengembalikan RiwayatTampil[]. */
export function DaftarRiwayat({ url, className }: { url: string; className?: string }) {
  const [hasil, setHasil] = useState<{ url: string; riwayat?: RiwayatTampil[]; galat?: string } | null>(null);
  const [coba, setCoba] = useState(0);
  useEffect(() => {
    const batal = new AbortController();
    apiGet<RiwayatTampil[]>(url, { signal: batal.signal }).then(
      (riwayat) => setHasil({ url, riwayat }),
      (e) => !batal.signal.aborted && setHasil({ url, galat: pesanGalat(e, "Riwayat gagal dimuat") }),
    );
    return () => batal.abort();
  }, [url, coba]);

  // Hasil milik alamat sebelumnya tidak ditampilkan.
  const kini = hasil?.url === url ? hasil : null;
  if (!kini) {
    return (
      <div className={cn("space-y-3", className)} role="status" aria-label="Memuat riwayat">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }
  if (kini.galat) {
    return (
      <div role="alert" className={cn("flex flex-wrap items-center gap-2 text-danger-ink", className)}>
        {kini.galat}
        <Button size="xs" variant="outline" className="text-foreground pointer-coarse:h-11" onClick={() => (setHasil(null), setCoba((n) => n + 1))}>
          <RotateCcw data-icon="inline-start" aria-hidden />
          Coba lagi
        </Button>
      </div>
    );
  }
  if (!kini.riwayat?.length) return <p className={cn("text-muted-foreground", className)}>Belum ada perubahan yang tercatat.</p>;

  return (
    <ol className={cn("space-y-4 border-l pl-4", className)}>
      {kini.riwayat.map((r) => (
        <li key={r.id} data-uji="riwayat" className="relative before:absolute before:top-1.5 before:-left-[21px] before:size-2.5 before:rounded-full before:border-2 before:border-background before:bg-border-strong">
          <p className="font-medium">{r.aksi}</p>
          {r.keterangan && <p className="text-muted-foreground wrap-anywhere">{r.keterangan}</p>}
          {r.perubahan.length > 0 && (
            <ul className="mt-0.5 space-y-0.5">
              {r.perubahan.map((p) => (
                <li key={p.kolom} className="whitespace-pre-line wrap-anywhere">
                  <span className="text-muted-foreground">
                    {p.kolom}: {p.lama || "kosong"}
                  </span>
                  <ArrowRight className="mx-1 inline size-3.5 align-[-2px] text-muted-foreground" aria-label="menjadi" />
                  {p.baru || "kosong"}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {r.oleh}, <time dateTime={r.at}>{waktuWita(r.at)}</time>
          </p>
        </li>
      ))}
    </ol>
  );
}
