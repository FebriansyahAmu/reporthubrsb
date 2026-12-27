"use client";

import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { cn } from "@/lib/cn";
import { JENIS_DOKUMEN } from "@/server/modules/komite-keperawatan/komkep.proker.constants";
import type { BerkasTampil } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { IKON_DOKUMEN } from "../program-kerja/tampilan";
import { tanggalPendek } from "../tampilan";
import { MenuDokumen } from "./MenuDokumen";

/** Satu berkas di panel jadwal dan halaman rapat: klik untuk melihat, menu untuk tindakan lain. */
export function BarisBerkas({
  berkas: b,
  berjenis = false,
  catatan,
  onLihat,
  onUbah,
  onHapus,
}: {
  berkas: BerkasTampil;
  /** Tulis juga jenisnya (di luar daftar kelengkapan). */
  berjenis?: boolean;
  /** Mis. asalnya, bila diunggah di tempat lain. */
  catatan?: string;
  onLihat: () => void;
  onUbah?: () => void;
  onHapus?: () => void;
}) {
  const Ikon = IKON_DOKUMEN[b.jenis];
  return (
    <div data-dokumen={b.id} className={cn("flex items-center gap-1", !berjenis && "-mr-1.5 ml-4")}>
      <Button
        variant="ghost"
        className="h-auto min-w-0 flex-1 shrink justify-start gap-2.5 px-2 py-1 text-left font-normal whitespace-normal pointer-coarse:min-h-11"
        onClick={onLihat}
      >
        <Ikon className="text-muted-foreground" aria-hidden />
        <span className="min-w-0">
          <span className="line-clamp-2 leading-snug wrap-anywhere">{b.judul}</span>
          <span className="block text-xs text-muted-foreground">
            {[berjenis && JENIS_DOKUMEN[b.jenis], b.nomor && `nomor ${b.nomor}`, tanggalPendek(b.tanggal), catatan].filter(Boolean).join(", ")}
          </span>
        </span>
        {b.terbatas && (
          <Badge variant="secondary" className="ml-auto">
            Terbatas
          </Badge>
        )}
      </Button>
      <MenuDokumen dokumen={b} onLihat={onLihat} onUbah={onUbah} onHapus={onHapus} />
    </div>
  );
}
