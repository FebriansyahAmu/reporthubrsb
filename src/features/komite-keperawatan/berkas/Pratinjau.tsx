"use client";

import { useRef, type ReactNode } from "react";
import { Download, ExternalLink } from "lucide-react";
import { buttonVariants } from "@/components/shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/shadcn/dialog";
import { cn } from "@/lib/cn";

const TAUTAN = cn(buttonVariants({ variant: "outline", size: "sm" }), "pointer-coarse:h-11");

/** Lihat satu berkas (PDF atau gambar) tanpa meninggalkan halamannya. `url` = API berkasnya. */
export function Pratinjau({
  url,
  gambar,
  judul,
  keterangan,
  onTutup,
  className,
}: {
  url: string;
  gambar: boolean;
  judul: string;
  keterangan: ReactNode;
  onTutup: () => void;
  className?: string;
}) {
  const popup = useRef<HTMLDivElement>(null);
  return (
    <Dialog open onOpenChange={(buka) => !buka && onTutup()}>
      {/* Fokus awalnya bukan di bingkai PDF: dari sana Esc tidak sampai ke dialog. */}
      <DialogContent ref={popup} initialFocus={popup} className={cn("sm:max-w-4xl", className)}>
        <DialogHeader>
          <DialogTitle className="pr-8 wrap-anywhere">{judul}</DialogTitle>
          <DialogDescription className="wrap-anywhere">{keterangan}</DialogDescription>
        </DialogHeader>
        <div className="grid min-h-48 place-items-center overflow-hidden rounded-lg bg-muted">
          {gambar ? (
            // eslint-disable-next-line @next/next/no-img-element -- dari route berizin, bukan optimizer publik
            <img src={url} alt={judul} className="max-h-[65dvh] max-w-full object-contain" />
          ) : (
            <iframe src={url} title={judul} className="h-[65dvh] w-full" />
          )}
        </div>
        <DialogFooter>
          {/* Tanpa atribut `download`: gagal di server bersertifikat self-signed (docs/desktop-tauri.md). */}
          <a href={`${url}?mode=unduh`} data-slot="button" className={TAUTAN}>
            <Download data-icon="inline-start" aria-hidden />
            Unduh
          </a>
          <a href={url} target="_blank" rel="noopener" data-slot="button" className={TAUTAN}>
            <ExternalLink data-icon="inline-start" aria-hidden />
            Buka di tab baru
          </a>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
