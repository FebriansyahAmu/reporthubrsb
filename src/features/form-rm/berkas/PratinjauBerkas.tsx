"use client";

import { ChevronLeft, ChevronRight, Download, ExternalLink, Trash2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/shadcn/dialog";
import { cn } from "@/lib/cn";
import { formatDate, formatDateTime } from "@/lib/format";
import { labelJenis, urlBerkas, type BerkasPenunjang } from "./berkas";

const TAUTAN = cn(buttonVariants({ variant: "outline", size: "sm" }));

/** Lihat satu berkas tanpa meninggalkan halaman pasien; panah berpindah ke berkas sebelum / sesudahnya. */
export function PratinjauBerkas({
  daftar,
  id,
  asal,
  onPindah,
  onTutup,
  onHapus,
}: {
  daftar: BerkasPenunjang[];
  id: string | null;
  asal: (b: BerkasPenunjang) => string | undefined;
  onPindah: (id: string) => void;
  onTutup: () => void;
  onHapus: (b: BerkasPenunjang) => void;
}) {
  const i = daftar.findIndex((b) => b.id === id);
  const b = daftar[i];
  if (!b) return null;
  const dari = asal(b);
  const nama = `${labelJenis(b.jenis)} ${formatDate(b.tanggal)}`;
  return (
    <Dialog open onOpenChange={(o) => !o && onTutup()}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{nama}</DialogTitle>
          <DialogDescription className="wrap-break-word">
            {b.keterangan || b.nama}
            <span className="block text-xs">
              Diunggah {formatDateTime(b.diunggahAt)}
              {b.olehNama && ` oleh ${b.olehNama}`}
              {dari && `, ${dari}`}
            </span>
          </DialogDescription>
        </DialogHeader>

        <div className="grid min-h-48 place-items-center overflow-hidden rounded-lg bg-muted">
          {b.gambar ? (
            // eslint-disable-next-line @next/next/no-img-element -- dari route berizin, bukan optimizer publik
            <img key={b.id} src={urlBerkas(b.id)} alt={nama} className="max-h-[65dvh] max-w-full object-contain" />
          ) : (
            <iframe key={b.id} src={urlBerkas(b.id)} title={nama} className="h-[65dvh] w-full" />
          )}
        </div>

        <DialogFooter>
          {daftar.length > 1 && (
            <div className="mr-auto flex items-center gap-1.5">
              <Button
                size="icon-sm"
                variant="outline"
                disabled={i === 0}
                focusableWhenDisabled
                className="data-disabled:opacity-50"
                onClick={() => onPindah(daftar[i - 1].id)}
                aria-label="Berkas sebelumnya"
              >
                <ChevronLeft aria-hidden />
              </Button>
              <span className="text-xs tabular-nums text-muted-foreground" aria-live="polite">
                {i + 1} dari {daftar.length}
              </span>
              <Button
                size="icon-sm"
                variant="outline"
                disabled={i === daftar.length - 1}
                focusableWhenDisabled
                className="data-disabled:opacity-50"
                onClick={() => onPindah(daftar[i + 1].id)}
                aria-label="Berkas berikutnya"
              >
                <ChevronRight aria-hidden />
              </Button>
            </div>
          )}
          {b.bolehHapus && (
            <Button
              size="sm"
              variant="ghost"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => onHapus(b)}
            >
              <Trash2 data-icon="inline-start" aria-hidden />
              Hapus
            </Button>
          )}
          {/* Tanpa atribut `download`: gagal di server bersertifikat self-signed (docs/desktop-tauri.md). */}
          <a href={urlBerkas(b.id, "unduh")} data-slot="button" className={TAUTAN}>
            <Download data-icon="inline-start" aria-hidden />
            Unduh
          </a>
          <a
            href={urlBerkas(b.id)}
            target="_blank"
            rel="noopener"
            data-slot="button"
            className={TAUTAN}
          >
            <ExternalLink data-icon="inline-start" aria-hidden />
            Buka di tab baru
          </a>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
