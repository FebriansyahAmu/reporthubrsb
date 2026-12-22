"use client";

import { Download, ExternalLink } from "lucide-react";
import { buttonVariants } from "@/components/shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/shadcn/dialog";
import { cn } from "@/lib/cn";
import type { BerkasIzin } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { waktuWita } from "../tampilan";

const TAUTAN = cn(buttonVariants({ variant: "outline", size: "sm" }), "pointer-coarse:h-11");

/** Lihat scan SIP tanpa meninggalkan halaman orangnya. */
export function PratinjauSip({ berkas: b, nomor, onTutup }: { berkas: BerkasIzin; nomor: string; onTutup: () => void }) {
  const url = `/api/komite-keperawatan/berkas/${b.id}`;
  const judul = `SIP nomor ${nomor}`;
  return (
    <Dialog open onOpenChange={(buka) => !buka && onTutup()}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="pr-8 wrap-anywhere">{judul}</DialogTitle>
          <DialogDescription className="wrap-anywhere">
            {b.nama}. Diunggah oleh {b.oleh}, {waktuWita(b.waktu)}
          </DialogDescription>
        </DialogHeader>
        <div className="grid min-h-48 place-items-center overflow-hidden rounded-lg bg-muted">
          {b.gambar ? (
            // eslint-disable-next-line @next/next/no-img-element -- dari route berizin, bukan optimizer publik
            <img src={url} alt={`Scan ${judul}`} className="max-h-[65dvh] max-w-full object-contain" />
          ) : (
            <iframe src={url} title={`Scan ${judul}`} className="h-[65dvh] w-full" />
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
