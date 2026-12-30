"use client";

import { ChevronDown } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/shadcn/dropdown-menu";
import { cn } from "@/lib/cn";
import { gantiStatus } from "@/server/modules/komite-keperawatan/komkep.pelatihan.aturan";
import {
  ARTI_PRIORITAS,
  ARTI_STATUS_PESERTA,
  DAFTAR_PRIORITAS,
  DAFTAR_STATUS_PESERTA,
  STATUS_PESERTA,
  type Prioritas,
  type StatusPeserta,
} from "@/server/modules/komite-keperawatan/komkep.pelatihan.constants";
import type { PelatihanTampil, PesertaTampil } from "@/server/modules/komite-keperawatan/komkep.pelatihan.service";
import { usePelatihan } from "./konteks";
import { kunciPrioritas, type KunciPrioritas } from "./saring";
import { TAMPILAN_PESERTA, TAMPILAN_PRIORITAS } from "./tampilan";

export function TandaPrioritas({ prioritas, className }: { prioritas: KunciPrioritas; className?: string }) {
  const { ikon: Ikon, tanda } = TAMPILAN_PRIORITAS[prioritas];
  return <Ikon className={cn("size-2.5 shrink-0", tanda, className)} aria-hidden />;
}

export function LencanaPrioritas({ prioritas }: { prioritas: KunciPrioritas }) {
  const { label, lencana } = TAMPILAN_PRIORITAS[prioritas];
  return (
    <Badge className={lencana}>
      <TandaPrioritas prioritas={prioritas} className="size-2.5!" />
      {label}
    </Badge>
  );
}

export function LencanaPeserta({ status, className, children }: { status: StatusPeserta; className?: string; /** Pengganti nama statusnya. */ children?: React.ReactNode }) {
  const { ikon: Ikon, lencana } = TAMPILAN_PESERTA[status];
  return (
    <Badge variant="outline" className={cn(lencana, className)}>
      <Ikon aria-hidden />
      {children ?? STATUS_PESERTA[status]}
    </Badge>
  );
}

/** Lencana yang bisa diklik: tombolnya setinggi lencana di layar biasa, setinggi jari di layar sentuh. */
const TOMBOL = "h-6 gap-1 rounded-full border px-2 text-xs font-medium hover:no-underline hover:brightness-96 aria-expanded:brightness-96 pointer-coarse:h-11 pointer-coarse:px-3";
const BUTIR = "items-start gap-2 py-1.5 pointer-coarse:py-2.5";

/** Ikon, nama, dan arti satu pilihan di menu. */
function Pilihan({ ikon, label, arti }: { ikon: React.ReactNode; label: string; arti: string }) {
  return (
    <>
      <span className="grid h-5 w-4 shrink-0 place-content-center" aria-hidden>
        {ikon}
      </span>
      <span className="min-w-0">
        <span className="block font-medium">{label}</span>
        <span className="block text-xs text-muted-foreground">{arti}</span>
      </span>
    </>
  );
}

/** Lencana prioritas; bagi yang boleh mengubah, sekaligus pilihannya. */
export function PilihPrioritas({ pelatihan: p }: { pelatihan: PelatihanTampil }) {
  const { boleh, ubahPrioritas } = usePelatihan();
  const kunci = kunciPrioritas(p.prioritas);
  if (!boleh.ubah) return <LencanaPrioritas prioritas={kunci} />;
  const { label, lencana } = TAMPILAN_PRIORITAS[kunci];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="link" size="xs" data-uji="prioritas" aria-label={`Prioritas ${p.nama}: ${label}, ganti`} className={cn(TOMBOL, "border-transparent", lencana)}>
            <TandaPrioritas prioritas={kunci} className="size-2.5!" />
            {label}
            <ChevronDown data-icon="inline-end" className="opacity-60" aria-hidden />
          </Button>
        }
      />
      <DropdownMenuContent align="start" className="tema-netral w-72 max-w-[calc(100vw-1rem)]">
        <DropdownMenuRadioGroup value={p.prioritas ?? ""} onValueChange={(v: Prioritas) => v !== p.prioritas && ubahPrioritas(p, v)}>
          {DAFTAR_PRIORITAS.map((k) => (
            <DropdownMenuRadioItem key={k} value={k} closeOnClick className={BUTIR}>
              <Pilihan ikon={<TandaPrioritas prioritas={k} className="size-3" />} label={TAMPILAN_PRIORITAS[k].label} arti={ARTI_PRIORITAS[k]} />
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function IsiPilihanStatus({ value, onPilih }: { value: StatusPeserta | ""; onPilih: (s: StatusPeserta) => void }) {
  return (
    <DropdownMenuContent align="start" className="tema-netral w-64 max-w-[calc(100vw-1rem)]">
      <DropdownMenuRadioGroup value={value} onValueChange={(v: StatusPeserta) => v !== value && onPilih(v)}>
        {DAFTAR_STATUS_PESERTA.map((s) => {
          const Ikon = TAMPILAN_PESERTA[s].ikon;
          return (
            <DropdownMenuRadioItem key={s} value={s} closeOnClick className={BUTIR}>
              <Pilihan ikon={<Ikon className="size-3.5" />} label={STATUS_PESERTA[s]} arti={ARTI_STATUS_PESERTA[s]} />
            </DropdownMenuRadioItem>
          );
        })}
      </DropdownMenuRadioGroup>
    </DropdownMenuContent>
  );
}

/** Lencana status peserta; bagi yang boleh mengubah, sekaligus pilihannya. `nama`: orangnya, atau pelatihannya di panel orang. */
export function PilihStatus({ peserta: p, nama }: { peserta: PesertaTampil; nama: string }) {
  const { d, boleh, ubahPeserta } = usePelatihan();
  if (!boleh.ubah) return <LencanaPeserta status={p.status} />;
  const { ikon: Ikon, lencana } = TAMPILAN_PESERTA[p.status];
  const pilih = (status: StatusPeserta) => {
    const ubah = gantiStatus(p.tahun, status, d.tahunIni);
    ubahPeserta([{ peserta: p, ubah }], `${STATUS_PESERTA[status]}: ${nama}`, ubah.tahun ? `Tahunnya menjadi ${ubah.tahun}.` : undefined);
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="link" size="xs" data-uji="status" aria-label={`Status ${nama}: ${STATUS_PESERTA[p.status]}, ganti`} className={cn(TOMBOL, lencana)}>
            <Ikon data-icon="inline-start" aria-hidden />
            {STATUS_PESERTA[p.status]}
            <ChevronDown data-icon="inline-end" className="opacity-60" aria-hidden />
          </Button>
        }
      />
      <IsiPilihanStatus value={p.status} onPilih={pilih} />
    </DropdownMenu>
  );
}
