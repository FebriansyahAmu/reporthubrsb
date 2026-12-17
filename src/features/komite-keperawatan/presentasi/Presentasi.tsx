"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Maximize, Minimize, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/shadcn/button";
import { cn } from "@/lib/cn";
import { PROFESI } from "@/server/modules/komite-keperawatan/komkep.constants";
import type { DasborKomkep } from "@/server/modules/komite-keperawatan/komkep.service";
import { querySaring } from "../dasbor/SaringDasbor";
import { tanggalPanjang } from "../tampilan";
import { susunSlide } from "./slide";

const PATH_DASBOR = "/komite-keperawatan";

/** Layar penuh lewat Fullscreen API; status dibaca dari dokumen, bukan disalin ke state. */
const dengarLayarPenuh = (cb: () => void) => {
  document.addEventListener("fullscreenchange", cb);
  return () => document.removeEventListener("fullscreenchange", cb);
};
const tanpaLangganan = () => () => {};

const gerakHalus = () => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

/** Tombol pengendali presentasi (remote, keyboard) — bukan saat mengetik atau di dalam lintasan (panahnya bawaan). */
const KE_DEPAN = new Set(["PageDown", "ArrowRight", "ArrowDown", " "]);
const KE_BELAKANG = new Set(["PageUp", "ArrowLeft", "ArrowUp"]);

/**
 * Mode presentasi (PRD §8.1): satu pokok per layar, huruf besar, tanpa nama/NIP.
 * Carousel scroll-snap: geser jari/trackpad dan panah pada lintasan bawaan peramban;
 * skrip hanya untuk tombol, penanda, pengumuman "Slide N dari M", dan tombol remote.
 */
export function Presentasi({ d }: { d: DasborKomkep }) {
  const slide = useMemo(() => susunSlide(d), [d]);
  const n = slide.length;
  const lintasan = useRef<HTMLDivElement>(null);
  const tombolSebelum = useRef<HTMLButtonElement>(null);
  const tombolBerikut = useRef<HTMLButtonElement>(null);
  const tujuan = useRef<number | null>(null);
  const terakhirMapan = useRef(0);
  const [kini, setKini] = useState(0);
  const [mapan, setMapan] = useState(0);
  const [umum, setUmum] = useState("");
  const layarPenuh = useSyncExternalStore(dengarLayarPenuh, () => document.fullscreenElement != null, () => false);
  const bisaLayarPenuh = useSyncExternalStore(tanpaLangganan, () => document.fullscreenEnabled, () => false);

  const terdekat = () => {
    const t = lintasan.current!;
    return Math.min(n - 1, Math.max(0, Math.round(t.scrollLeft / t.clientWidth)));
  };

  function ke(i: number) {
    const t = lintasan.current;
    const s = t?.children[i] as HTMLElement | undefined;
    if (!t || !s) return;
    tujuan.current = i;
    setKini(i);
    t.scrollTo({ left: s.offsetLeft, behavior: gerakHalus() });
  }
  // Klik beruntun berangkat dari slide yang sedang dituju, bukan yang terlihat.
  const geser = (arah: number) => ke(Math.min(n - 1, Math.max(0, (tujuan.current ?? terdekat()) + arah)));

  useEffect(() => {
    const t = lintasan.current;
    if (!t) return;
    let bingkai = 0;
    let jeda = 0;
    // Tanpa `scrollend`: anggap gulir selesai setelah 150 ms tanpa gulir.
    const tanpaScrollend = !("onscrollend" in t);
    const mapankan = () => {
      const i = terdekat();
      tujuan.current = null;
      setKini(i);
      setMapan(i);
      if (i !== terakhirMapan.current) {
        terakhirMapan.current = i;
        setUmum(`Slide ${i + 1} dari ${n}: ${slide[i].judul}`);
      }
    };
    const gulir = () => {
      if (tujuan.current == null && !bingkai) {
        bingkai = requestAnimationFrame(() => {
          bingkai = 0;
          setKini(terdekat());
        });
      }
      if (tanpaScrollend) {
        clearTimeout(jeda);
        jeda = window.setTimeout(mapankan, 150);
      }
    };
    t.addEventListener("scroll", gulir, { passive: true });
    t.addEventListener("scrollend", mapankan);
    return () => {
      t.removeEventListener("scroll", gulir);
      t.removeEventListener("scrollend", mapankan);
      cancelAnimationFrame(bingkai);
      clearTimeout(jeda);
    };
  });

  // Tombol yang jadi nonaktif sambil difokus: pindahkan fokus ke tombol seberangnya.
  useEffect(() => {
    if (mapan === 0 && document.activeElement === tombolSebelum.current) tombolBerikut.current?.focus();
    if (mapan === n - 1 && document.activeElement === tombolBerikut.current) tombolSebelum.current?.focus();
  }, [mapan, n]);

  useEffect(() => {
    const tekan = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [contenteditable=true]")) return;
      // Panah di lintasan: bawaan peramban (scroll-snap). Spasi/Enter di tombol: menekan tombolnya.
      if (lintasan.current?.contains(el) && e.key.startsWith("Arrow")) return;
      if (el.closest("button, a") && (e.key === " " || e.key === "Enter")) return;
      let i: number | null = null;
      if (KE_DEPAN.has(e.key)) i = (tujuan.current ?? terdekat()) + 1;
      else if (KE_BELAKANG.has(e.key)) i = (tujuan.current ?? terdekat()) - 1;
      else if (e.key === "Home") i = 0;
      else if (e.key === "End") i = n - 1;
      if (i == null) return;
      e.preventDefault();
      ke(Math.min(n - 1, Math.max(0, i)));
    };
    document.addEventListener("keydown", tekan);
    return () => document.removeEventListener("keydown", tekan);
  });

  const alihLayarPenuh = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
  const saringan = [d.saring.profesi && PROFESI[d.saring.profesi], d.saring.unit].filter(Boolean).join(", ");

  return (
    <main>
      <section aria-roledescription="carousel" aria-label="Presentasi kredensialing perawat dan bidan" className="flex h-dvh flex-col overflow-hidden">
        <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-2.5 sm:px-8">
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold">Komite Keperawatan</p>
            <p className="text-muted-foreground">
              Per {tanggalPanjang(d.hariIni)}
              {saringan && `, ${saringan}`}
            </p>
          </div>
          {bisaLayarPenuh && (
            <Button size="sm" variant="outline" className="pointer-coarse:h-11" onClick={alihLayarPenuh}>
              {layarPenuh ? <Minimize data-icon="inline-start" aria-hidden /> : <Maximize data-icon="inline-start" aria-hidden />}
              {layarPenuh ? "Keluar layar penuh" : "Layar penuh"}
            </Button>
          )}
          <Link
            href={`${PATH_DASBOR}${querySaring(d.saring)}`}
            data-slot="button"
            className={cn(buttonVariants({ size: "sm", variant: "ghost" }), "pointer-coarse:h-11")}
          >
            <X data-icon="inline-start" aria-hidden />
            Selesai
          </Link>
        </header>

        {/* Tombol sebelum lintasan (urutan DOM), tampil di bawah. */}
        <div className="order-last flex shrink-0 items-center justify-between gap-3 border-t px-4 py-2.5 sm:px-8">
          <Button
            ref={tombolSebelum}
            size="sm"
            variant="outline"
            className="touch-manipulation pointer-coarse:h-11"
            disabled={mapan === 0}
            onClick={() => geser(-1)}
          >
            <ChevronLeft data-icon="inline-start" aria-hidden />
            Sebelumnya
          </Button>
          <nav aria-label="Pilih slide" className="flex min-w-0 flex-wrap items-center justify-center gap-1">
            {slide.map((s, i) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Ke slide ${i + 1}: ${s.judul}`}
                aria-current={i === kini ? "true" : undefined}
                title={s.judul}
                onClick={() => ke(i)}
                className="group grid size-6 touch-manipulation place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-9"
              >
                <span className="block size-2 rounded-full bg-border-strong transition-all group-hover:bg-muted-foreground group-aria-[current=true]:h-2 group-aria-[current=true]:w-5 group-aria-[current=true]:bg-primary motion-reduce:transition-none" />
              </button>
            ))}
            <span className="ml-2 text-sm text-muted-foreground tabular-nums" aria-hidden>
              {kini + 1} / {n}
            </span>
          </nav>
          <Button
            ref={tombolBerikut}
            size="sm"
            variant={mapan === n - 1 ? "outline" : "default"}
            className="touch-manipulation pointer-coarse:h-11"
            disabled={mapan === n - 1}
            onClick={() => geser(1)}
          >
            Berikutnya
            <ChevronRight data-icon="inline-end" aria-hidden />
          </Button>
        </div>

        <div
          ref={lintasan}
          tabIndex={0}
          role="group"
          aria-label="Slide"
          className="relative flex min-h-0 flex-1 touch-manipulation snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain outline-none [scrollbar-width:none]! focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset [&::-webkit-scrollbar]:hidden"
        >
          {slide.map((s, i) => (
            <div
              key={s.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} dari ${n}: ${s.judul}`}
              data-slide={s.id}
              // Container dua sumbu: ukuran huruf slide mengikuti lebar DAN tinggi layar (proyektor 1366×768 juga muat).
              className="flex h-full flex-[0_0_100%] snap-center snap-always overflow-y-auto px-6 py-[clamp(1rem,4cqh,2.5rem)] [container-type:size] sm:px-12 lg:px-20"
            >
              <div className="m-auto flex w-full max-w-6xl flex-col gap-[clamp(0.75rem,min(3cqi,4cqh),2.5rem)]">{s.isi}</div>
            </div>
          ))}
        </div>

        <p role="status" aria-live="polite" className="sr-only">
          {umum}
        </p>
      </section>
    </main>
  );
}

export type IsiSlide = { id: string; judul: string; isi: ReactNode };
