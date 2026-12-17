"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { CircleAlert, Loader2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/shadcn/dialog";
import { cn } from "@/lib/cn";
import type { PerubahanKolom } from "@/server/modules/komite-keperawatan/komkep.isian";
import { fokuskan, type useIsian } from "./useIsian";

type Formulir = Pick<ReturnType<typeof useIsian>, "form" | "pesan" | "sibuk" | "kotor" | "simpan"> & { berubah: PerubahanKolom[] };

/** Dialog berisi satu formulir (useIsian). Menutup dengan isian yang belum disimpan ditanyakan dulu. */
export function DialogIsian({
  f,
  judul,
  keterangan,
  labelSimpan,
  bahaya = false,
  fokus,
  onTutup,
  className,
  children,
}: {
  f: Formulir;
  judul: string;
  keterangan?: ReactNode;
  labelSimpan: string;
  /** Tombol simpannya menghapus atau membatalkan sesuatu. */
  bahaya?: boolean;
  /** Kolom yang langsung difokuskan saat dibuka. */
  fokus?: string;
  onTutup: () => void;
  className?: string;
  children: ReactNode;
}) {
  const { form, kotor, sibuk } = f;
  const idTanya = useId();
  const [tanya, setTanya] = useState(false);
  const sebelumTanya = useRef<Element | null>(null);

  useEffect(() => {
    if (!kotor) return;
    const tahan = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", tahan);
    return () => window.removeEventListener("beforeunload", tahan);
  }, [kotor]);

  const tutup = () => {
    if (sibuk || tanya) return;
    if (!kotor) return onTutup();
    sebelumTanya.current = document.activeElement;
    setTanya(true);
  };
  const lanjut = () => {
    setTanya(false);
    if (sebelumTanya.current instanceof HTMLElement) sebelumTanya.current.focus();
  };

  return (
    <Dialog open disablePointerDismissal={kotor} onOpenChange={(o) => !o && (tanya ? lanjut() : tutup())}>
      <DialogContent
        // Kaki menempel di bawah: kolom yang difokuskan digulir sampai lepas darinya.
        className={cn("scroll-pb-20", className)}
        initialFocus={() => (fokus && fokuskan(form.current?.querySelector(`[data-kolom="${fokus}"]`))) || true}
      >
        <DialogHeader>
          <DialogTitle>{judul}</DialogTitle>
          {keterangan && <DialogDescription>{keterangan}</DialogDescription>}
        </DialogHeader>

        <form ref={form} noValidate onSubmit={f.simpan} className="@container flex min-w-0 flex-col gap-4">
          {f.berubah.length > 0 && (
            <div data-bentrok tabIndex={-1} className="flex gap-2 rounded-lg bg-warning-soft px-3 py-2 text-warning-ink outline-none">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              <p>
                <span className="font-semibold">Data ini baru saja diubah orang lain.</span> Isian Anda masih ada. Periksa kolom yang
                ditandai, lalu simpan lagi.
              </p>
            </div>
          )}

          {children}

          <DialogFooter className="sticky -bottom-4 z-1 bg-[color-mix(in_oklab,var(--muted)_50%,var(--popover))]">
            <div role="alert" className="contents">
              {f.pesan && (
                <p className="flex w-full gap-2 text-danger-ink">
                  <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                  {f.pesan}
                </p>
              )}
            </div>
            {tanya && (
              // Melayang di atas kaki: "Batal" dan "Simpan" tidak bergeser di bawah kursor.
              <div
                data-uji="tanya-tutup"
                className="absolute inset-x-0 bottom-full flex flex-wrap items-center justify-end gap-2 border-y bg-warning-soft px-4 py-3 text-warning-ink"
              >
                <p id={idTanya} className="mr-auto">
                  Isian Anda belum disimpan.
                </p>
                <Button size="sm" variant="ghost" className="text-danger-ink hover:bg-danger-soft hover:text-danger-ink pointer-coarse:h-11" onClick={onTutup}>
                  Buang isian
                </Button>
                <Button autoFocus size="sm" variant="outline" aria-describedby={idTanya} className="text-foreground pointer-coarse:h-11" onClick={lanjut}>
                  Lanjut mengisi
                </Button>
              </div>
            )}
            <Button size="sm" variant="outline" className="pointer-coarse:h-11" disabled={sibuk} onClick={tutup}>
              Batal
            </Button>
            <Button
              type="submit"
              size="sm"
              variant={bahaya ? "destructive" : "default"}
              className={cn("pointer-coarse:h-11", bahaya && "bg-danger text-white hover:bg-danger/85")}
              disabled={sibuk}
              focusableWhenDisabled
            >
              {sibuk && <Loader2 data-icon="inline-start" className="animate-spin motion-reduce:animate-none" aria-hidden />}
              {labelSimpan}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
