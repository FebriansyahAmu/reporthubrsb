"use client";

import { useRef, useState, type ReactNode } from "react";
import { Check, ChevronRight, Copy, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/shadcn/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/shadcn/collapsible";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/shadcn/empty";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";

/** Potongan yang dipakai semua bagian halaman detail. */

/** Warna pengenal tiap bagian. Bukan status: status selalu berupa lencana yang bertulisan. */
const WARNA = {
  teal: "bg-teal-soft text-teal-ink",
  plum: "bg-plum-soft text-plum-ink",
  biru: "bg-brand-soft text-brand",
  kuning: "bg-warning-soft text-warning-ink",
  hijau: "bg-success-soft text-success-ink",
  netral: "bg-muted text-muted-foreground",
} as const;
type Warna = keyof typeof WARNA;

export const IkonBagian = ({ ikon: Ikon, warna }: { ikon: LucideIcon; warna: Warna }) => (
  <span className={cn("grid size-8 shrink-0 place-content-center rounded-lg", WARNA[warna])} aria-hidden>
    <Ikon className="size-4" />
  </span>
);

export function Bagian({
  judul,
  ikon,
  warna = "netral",
  tanda,
  aksi,
  children,
  uji,
}: {
  judul: string;
  ikon: LucideIcon;
  warna?: Warna;
  /** Di samping judul. */
  tanda?: ReactNode;
  aksi?: ReactNode;
  children: ReactNode;
  uji: string;
}) {
  return (
    <Card data-uji={uji}>
      <CardHeader className="items-center">
        <CardTitle className="flex items-center gap-2.5">
          <IkonBagian ikon={ikon} warna={warna} />
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <h2>{judul}</h2>
            {tanda}
          </div>
        </CardTitle>
        {aksi && <CardAction className="self-center">{aksi}</CardAction>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

/** Bagian yang belum ada isinya. Satu baris, supaya yang kosong tidak memakan tempat. */
export const Kosong = ({ ikon: Ikon, judul, children, warna = "netral" }: { ikon: LucideIcon; judul: string; children?: ReactNode; warna?: Warna }) => (
  <Empty className="flex-row justify-start gap-3 rounded-lg border px-3 py-2.5 text-left">
    <EmptyMedia variant="icon" className={cn("mb-0", WARNA[warna])}>
      <Ikon aria-hidden />
    </EmptyMedia>
    <EmptyHeader className="max-w-none items-start gap-0">
      <EmptyTitle>{judul}</EmptyTitle>
      {children && <EmptyDescription className="text-[13px]">{children}</EmptyDescription>}
    </EmptyHeader>
  </Empty>
);

/** Label–isi; isi kosong ditulis terang-terangan. */
export function Rinci({ label, children, className }: { label: string; children?: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <dt className="text-[13px] text-muted-foreground">{label}</dt>
      <dd className="wrap-break-word">{children || <span className="text-muted-foreground">Belum diisi</span>}</dd>
    </div>
  );
}

/** Isi yang jarang dibaca (yang lama, yang dihapus): tertutup sampai diminta. */
export function Lipatan({ judul, jumlah, uji, children }: { judul: string; jumlah: number; uji: string; children: ReactNode }) {
  return (
    <Collapsible data-uji={uji} className="border-t pt-2">
      <CollapsibleTrigger render={<Button size="sm" variant="ghost" className="group/lipatan -ml-2 text-muted-foreground pointer-coarse:h-11" />}>
        <ChevronRight data-icon="inline-start" className="transition-transform group-data-panel-open/lipatan:rotate-90 motion-reduce:transition-none" aria-hidden />
        {judul}
        <Badge variant="secondary" className="min-w-5 px-1.5 tabular-nums">
          {jumlah}
        </Badge>
      </CollapsibleTrigger>
      {/* Ruang tepi: bingkai fokus di dalamnya tidak terpotong. */}
      <CollapsibleContent className="-mx-1 px-1">
        <div className="pt-2 pb-1">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
}

/** `navigator.clipboard` hanya ada di HTTPS dan localhost; di alamat jaringan dalam dipakai cara lama. */
async function salinTeks(teks: string): Promise<void> {
  if (navigator.clipboard) return navigator.clipboard.writeText(teks);
  const bantu = document.createElement("textarea");
  bantu.value = teks;
  bantu.style.cssText = "position:fixed;opacity:0";
  document.body.append(bantu);
  bantu.select();
  const berhasil = document.execCommand("copy");
  bantu.remove();
  if (!berhasil) throw new Error("Penyalinan ditolak browser");
}

/** `apa`: yang disalin, mis. "NIP". */
export function TombolSalin({ teks, apa }: { teks: string; apa: string }) {
  const toast = useToast();
  const tombol = useRef<HTMLButtonElement>(null);
  const [tersalin, setTersalin] = useState(false);

  async function salin() {
    try {
      await salinTeks(teks);
      setTersalin(true);
      setTimeout(() => setTersalin(false), 1600);
    } catch {
      toast.error(`${apa} belum tersalin`, "Blok teksnya, lalu salin sendiri.");
    }
    tombol.current?.focus();
  }

  return (
    <Button
      ref={tombol}
      size="icon-xs"
      variant="ghost"
      title={`Salin ${apa}`}
      aria-label={tersalin ? `${apa} tersalin` : `Salin ${apa}`}
      // Sasaran sentuhnya 44 px, tetapi barisnya tidak ikut meninggi.
      className="text-muted-foreground pointer-coarse:-my-3 pointer-coarse:size-11"
      onClick={salin}
    >
      {tersalin ? <Check className="text-success" aria-hidden /> : <Copy aria-hidden />}
    </Button>
  );
}
