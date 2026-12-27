"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { CircleAlert, Loader2, TriangleAlert, type LucideIcon } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/shadcn/dialog";
import { cn } from "@/lib/cn";
import type { PerubahanKolom } from "@/server/modules/komite-keperawatan/komkep.isian";
import { fokuskan, type useIsian } from "./useIsian";

type Formulir = Pick<ReturnType<typeof useIsian>, "form" | "pesan" | "sibuk" | "kotor" | "simpan"> & { berubah: PerubahanKolom[] };

/** Getar ke samping yang mereda. Posisi dialog memakai `translate`, jadi `transform` bebas dipakai di sini. */
const GETAR: Keyframe[] = [0, -10, 9, -7, 5, -3, 0].map((x) => ({ transform: `translateX(${x}px)` }));

/** Dialog berisi satu formulir (useIsian). Menutup dengan isian yang belum disimpan ditanyakan dulu. */
export function DialogIsian({
  f,
  judul,
  ikon: Ikon,
  keterangan,
  labelSimpan,
  labelTutup = "Batal",
  bahaya = false,
  fokus,
  kunci = false,
  samping,
  info,
  onTutup,
  className,
  children,
}: {
  f: Formulir;
  judul: string;
  ikon?: LucideIcon;
  keterangan?: ReactNode;
  labelSimpan: string;
  /** Formulir yang tetap terbuka setelah disimpan memakai "Tutup". */
  labelTutup?: string;
  /** Tombol simpannya menghapus atau membatalkan sesuatu. */
  bahaya?: boolean;
  /** Kolom yang langsung difokuskan saat dibuka. */
  fokus?: string;
  /** Hanya tombol `labelTutup` yang menutup. Klik di luar dan Esc dijawab dengan getaran dan pesan. */
  kunci?: boolean;
  /** Panel kiri; tampil bila dialognya cukup lebar. */
  samping?: ReactNode;
  /** Keterangan di kiri tombol (hanya dialog `kunci`). */
  info?: ReactNode;
  onTutup: () => void;
  className?: string;
  children: ReactNode;
}) {
  const { form, kotor, sibuk } = f;
  const id = useId();
  const popup = useRef<HTMLDivElement>(null);
  const [tanya, setTanya] = useState(false);
  const [tertahan, setTertahan] = useState(false);
  const sebelumTanya = useRef<Element | null>(null);
  const terakhirFokus = useRef<HTMLElement | null>(null);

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
  const tahan = () => {
    if (sibuk) return;
    setTertahan(true);
    // Klik di latar melepas fokus dari isian; kembalikan ke tempat semula.
    if (!popup.current?.contains(document.activeElement)) terakhirFokus.current?.focus({ preventScroll: true });
    if (window.matchMedia("(prefers-reduced-motion: no-preference)").matches) {
      popup.current?.animate(GETAR, { duration: 420, easing: "ease-out" });
    }
  };

  return (
    <Dialog
      open
      disablePointerDismissal={kotor && !kunci}
      onOpenChange={(buka, { reason }) => {
        if (buka) return;
        if (tanya && reason !== "outside-press") lanjut();
        else if (kunci) tahan();
        else tutup();
      }}
    >
      <DialogContent
        ref={popup}
        showCloseButton={!kunci}
        className={cn("gap-0 p-0", className)}
        initialFocus={() => (fokus && fokuskan(form.current?.querySelector(`[data-kolom="${fokus}"]`))) || true}
      >
        <form
          ref={form}
          noValidate
          onSubmit={f.simpan}
          onFocus={(e) => {
            terakhirFokus.current = e.target;
          }}
          onInput={() => setTertahan(false)}
          onClick={() => setTertahan(false)}
          className="@container/dialog flex min-h-0 flex-1 flex-col"
        >
          <DialogHeader className={cn("shrink-0 flex-row items-center gap-3 border-b px-4 py-3 @3xl/dialog:px-6 @3xl/dialog:py-4", kunci ? "pr-4" : "pr-12")}>
            {Ikon && (
              <span className="grid size-10 shrink-0 place-content-center rounded-lg bg-primary/10 text-primary" aria-hidden>
                <Ikon className="size-5" />
              </span>
            )}
            <div className="flex min-w-0 flex-col gap-0.5">
              <DialogTitle>{judul}</DialogTitle>
              {keterangan && <DialogDescription>{keterangan}</DialogDescription>}
            </div>
          </DialogHeader>

          {/* Tinggi terkecil: di layar yang sangat pendek seluruh dialog yang digulir, isiannya tidak habis terjepit. */}
          <div className="flex min-h-32 flex-1">
            {samping && (
              <aside className="hidden w-64 shrink-0 overflow-y-auto overscroll-contain border-r bg-muted/50 p-5 @3xl/dialog:block">{samping}</aside>
            )}
            <div
              data-gulir
              className="@container relative flex min-w-0 flex-1 scroll-py-4 flex-col gap-4 overflow-y-auto overscroll-contain p-4 @3xl/dialog:gap-5 @3xl/dialog:p-6"
            >
              {f.berubah.length > 0 && (
                <div data-bentrok tabIndex={-1} className="flex gap-2 rounded-lg bg-warning-soft px-3 py-2 text-warning-ink outline-none">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <p>
                    <span className="font-semibold">Data ini baru saja diubah orang lain.</span> Isian Anda masih ada. Periksa kolom
                    yang ditandai, lalu simpan lagi.
                  </p>
                </div>
              )}
              {children}
            </div>
          </div>

          <DialogFooter className="relative mx-0 mb-0 shrink-0 @3xl/dialog:px-6">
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
                className="absolute inset-x-0 bottom-full flex flex-wrap items-center justify-end gap-2 border-y bg-warning-soft px-4 py-3 text-warning-ink @3xl/dialog:px-6"
              >
                <p id={`${id}-tanya`} className="mr-auto">
                  Isian Anda belum disimpan.
                </p>
                <Button size="sm" variant="ghost" className="text-danger-ink hover:bg-danger-soft hover:text-danger-ink pointer-coarse:h-11" onClick={onTutup}>
                  Buang isian
                </Button>
                <Button
                  autoFocus
                  size="sm"
                  variant="outline"
                  aria-describedby={`${id}-tanya`}
                  className="text-foreground pointer-coarse:h-11"
                  onClick={lanjut}
                >
                  Lanjut mengisi
                </Button>
              </div>
            )}
            {kunci && (
              // Pesan dan `info` bergantian di tempat yang sama, jadi tombolnya tidak bergeser.
              <div className="flex min-h-7 w-full min-w-0 items-center @lg/dialog:mr-auto @lg/dialog:w-auto">
                <p id={`${id}-tertahan`} role="status" data-uji="tertahan" className="font-medium">
                  {tertahan && `Untuk menutup, klik ${labelTutup}.`}
                </p>
                {!tertahan && info}
              </div>
            )}
            <Button
              size="sm"
              variant="outline"
              className={cn("pointer-coarse:h-11", tertahan && "border-ring ring-3 ring-ring/50")}
              aria-describedby={tertahan ? `${id}-tertahan` : undefined}
              disabled={sibuk}
              onClick={tutup}
            >
              {labelTutup}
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
