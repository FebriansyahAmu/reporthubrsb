"use client";

import { Button } from "@/components/shadcn/button";
import { cn } from "@/lib/cn";
import { JENIS_DOKUMEN } from "@/server/modules/komite-keperawatan/komkep.proker.constants";
import type { BerkasTampil } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { IKON_DOKUMEN } from "../program-kerja/tampilan";
import { MenuDokumen } from "./MenuDokumen";

/** Satu berkas dalam bentuk ringkas: klik untuk melihat, menu untuk tindakan lain. */
export function ChipDokumen({
  dokumen: d,
  onLihat,
  onUbah,
  onHapus,
  className,
}: {
  dokumen: BerkasTampil;
  onLihat: () => void;
  onUbah?: () => void;
  onHapus?: () => void;
  className?: string;
}) {
  const Ikon = IKON_DOKUMEN[d.jenis];
  return (
    <span data-dokumen={d.id} className={cn("inline-flex max-w-full min-w-0 items-center rounded-lg border bg-background", className)}>
      <Button
        size="sm"
        variant="ghost"
        title={d.judul}
        className="min-w-0 shrink justify-start gap-1.5 font-normal pointer-coarse:h-11"
        onClick={onLihat}
      >
        <Ikon data-icon="inline-start" className="text-primary" aria-hidden />
        <span className="font-medium">{JENIS_DOKUMEN[d.jenis]}</span>
        <span className="max-w-48 min-w-0 truncate text-muted-foreground">{d.nomor || d.judul}</span>
      </Button>
      <MenuDokumen dokumen={d} onLihat={onLihat} onUbah={onUbah} onHapus={onHapus} />
    </span>
  );
}
