"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlarmClock, ArrowRight, BellRing, ChevronRight, Trash2, UserRoundPlus } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Card } from "@/components/shadcn/card";
import { IdentitasSementaraDialog } from "@/features/form-rm/isian/IdentitasSementaraDialog";
import type { KodeForm } from "@/features/form-rm/registry";
import { JAM_PERINGATAN_BELUM_TERTAUT, ringkasSementara, terlaluLamaBelumTertaut } from "@/features/form-rm/sementara";
import { urlIsian } from "@/features/form-rm/url";
import { formatDateTime, formatRelatif } from "@/lib/format";
import type { IsianBelumTertaut } from "@/server/modules/form-rm/isian.types";
import { HapusTriaseDialog } from "./HapusTriaseDialog";

/** Mulai triase untuk pasien yang belum didaftarkan di SIMRS (identitas sementara dulu). */
export function TombolTriaseBaru({ kode }: { kode: KodeForm }) {
  const [buka, setBuka] = useState(false);
  return (
    <>
      <Button onClick={() => setBuka(true)}>
        <UserRoundPlus data-icon="inline-start" aria-hidden />
        Triase pasien baru
      </Button>
      {buka && <IdentitasSementaraDialog mode={{ jenis: "buat", kode }} onTutup={() => setBuka(false)} />}
    </>
  );
}

const TERBARU = 3;

/**
 * Pasien yang sudah diisi triasenya tetapi belum ditautkan ke pendaftaran:
 * tak punya NOPEN, jadi tak mungkin muncul di daftar episode di bawahnya.
 * Tertutup = satu baris pemberitahuan (jumlah) + 3 terbaru; dibuka = semuanya.
 * `<details>` asli: "Cari di halaman" (Ctrl+F) tetap menemukan nama di dalamnya.
 * `sekarang` dari server agar render stabil.
 */
export function DaftarBelumTerdaftar({
  kode,
  items,
  total,
  sekarang,
  bolehHapus,
}: {
  kode: KodeForm;
  /** Terbaru dulu, dibatasi server. */
  items: IsianBelumTertaut[];
  total: number;
  sekarang: string;
  bolehHapus: boolean;
}) {
  const router = useRouter();
  const ringkasan = useRef<HTMLElement>(null);
  const pemicu = useRef<HTMLButtonElement | null>(null);
  const [hapusId, setHapusId] = useState<string | null>(null);
  // Baris hilang seketika; data server menyusul lewat router.refresh().
  const [terhapus, setTerhapus] = useState<ReadonlySet<string>>(new Set());

  const tampil = items.filter((it) => !terhapus.has(it.id));
  if (tampil.length === 0) return null;
  const jumlah = total - (items.length - tampil.length);
  const now = new Date(sekarang).getTime();
  const lama = tampil.filter((it) => terlaluLamaBelumTertaut(it.dibuatAt, now)).length;
  const dihapus = tampil.find((it) => it.id === hapusId);
  const alamat = (id: string) => urlIsian("pasien", { kode, id, nopen: "" });

  const tutup = (fokus: HTMLElement | null) => {
    setHapusId(null);
    fokus?.focus();
  };

  return (
    <Card className="@container gap-0 py-0 shadow-xs">
      <section
        aria-label="Belum terdaftar di SIMRS"
        className="group/belum flex flex-wrap items-center bg-warning-soft/60"
      >
        <details className="group/rinci min-w-0 basis-full @4xl:basis-auto @4xl:open:basis-full">
          <summary
            ref={ringkasan}
            className="flex cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1 px-4 py-2.5 transition-colors hover:bg-warning-soft focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset [&::-webkit-details-marker]:hidden"
          >
            <ChevronRight
              className="size-4 shrink-0 text-muted-foreground transition-transform group-open/rinci:rotate-90 motion-reduce:transition-none"
              aria-hidden
            />
            <BellRing className="size-4 shrink-0 text-warning-ink" aria-hidden />
            <span className="font-semibold">{jumlah} pasien belum terdaftar di SIMRS</span>
            {lama > 0 && (
              <Badge variant="danger" className="@max-md:ml-12">
                <AlarmClock aria-hidden />
                {lama} lebih dari {JAM_PERINGATAN_BELUM_TERTAUT} jam
              </Badge>
            )}
          </summary>

          <div className="border-t bg-card">
            <p className="border-b px-4 py-2 text-xs text-muted-foreground">
              Setelah pasien didaftarkan, buka triasenya lalu pilih Tautkan ke pasien.
              {jumlah > tampil.length && ` Ditampilkan ${tampil.length} terbaru.`}
            </p>
            <ul id="daftar-belum-terdaftar" className="relative max-h-96 divide-y overflow-y-auto">
              {tampil.map((it) => (
                <li key={it.id} className="flex items-center gap-1 pr-2 transition-colors hover:bg-muted/60">
                  <Link
                    href={alamat(it.id)}
                    prefetch={false}
                    className="group/baris grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-2.5 pr-2 pl-4 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
                  >
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate font-medium">{ringkasSementara(it)}</span>
                        {it.milikSaya && <Badge variant="secondary">Anda</Badge>}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground" title={formatDateTime(it.dibuatAt)}>
                        {formatRelatif(it.dibuatAt, now)}
                        {it.ciri && `, ${it.ciri}`}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
                      <span className="@max-md:sr-only">Buka</span>
                      <ArrowRight className="size-3.5 transition-transform group-hover/baris:translate-x-0.5" aria-hidden />
                    </span>
                  </Link>
                  {bolehHapus && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      aria-label={`Hapus triase ${it.sebutan}`}
                      onClick={(e) => {
                        pemicu.current = e.currentTarget;
                        setHapusId(it.id);
                      }}
                    >
                      <Trash2 aria-hidden />
                      <span className="@max-md:hidden">Hapus</span>
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </details>

        <ul
          aria-label={`${Math.min(TERBARU, tampil.length)} pasien terbaru`}
          className="flex min-w-0 flex-1 flex-col gap-1.5 px-4 pb-2.5 group-has-[details[open]]/belum:hidden @xl:flex-row @4xl:justify-end @4xl:py-2"
        >
          {tampil.slice(0, TERBARU).map((it) => (
            <li key={it.id} className="min-w-0">
              <Link
                href={alamat(it.id)}
                prefetch={false}
                title={`${ringkasSementara(it)}, dibuat ${formatDateTime(it.dibuatAt)}`}
                className="flex h-7 items-center gap-1.5 rounded-lg border bg-card px-2.5 text-[0.8rem] transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <span className="truncate font-medium">{it.sebutan}</span>
                <span className="shrink-0 text-xs @max-xl:ml-auto text-muted-foreground">{formatRelatif(it.dibuatAt, now)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {dihapus && (
        <HapusTriaseDialog
          key={dihapus.id}
          item={dihapus}
          onTutup={() => tutup(pemicu.current)}
          onTerhapus={() => {
            setTerhapus((s) => new Set(s).add(dihapus.id));
            tutup(ringkasan.current);
            router.refresh();
          }}
          onBerubah={() => {
            tutup(pemicu.current);
            router.refresh();
          }}
        />
      )}
    </Card>
  );
}
