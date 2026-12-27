"use client";

import { CalendarCog, EllipsisVertical, Trash2 } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/shadcn/dropdown-menu";
import type { KegiatanTampil } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { cn } from "@/lib/cn";
import type { BolehKegiatan } from "./tampilan";

const BUTIR = "gap-2 pointer-coarse:py-2.5";

/** Ubah atau hapus kegiatannya sendiri. Kosong bila tidak ada yang boleh. */
export function MenuKegiatan({
  kegiatan: k,
  boleh,
  onUbah,
  onHapus,
  className,
}: {
  kegiatan: KegiatanTampil;
  boleh: BolehKegiatan;
  onUbah: (k: KegiatanTampil) => void;
  onHapus: (k: KegiatanTampil) => void;
  className?: string;
}) {
  if (!k.bolehUbah || (!boleh.ubah && !boleh.hapus)) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button size="icon-sm" variant="ghost" aria-label={`Tindakan untuk kegiatan ${k.nama}`} className={cn("text-muted-foreground pointer-coarse:size-11", className)}>
            <EllipsisVertical aria-hidden />
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="tema-netral w-44">
        {boleh.ubah && (
          <DropdownMenuItem className={BUTIR} onClick={() => onUbah(k)}>
            <CalendarCog aria-hidden />
            Ubah kegiatan
          </DropdownMenuItem>
        )}
        {boleh.ubah && boleh.hapus && <DropdownMenuSeparator />}
        {boleh.hapus && (
          <DropdownMenuItem variant="destructive" className={BUTIR} onClick={() => onHapus(k)}>
            <Trash2 aria-hidden />
            Hapus kegiatan
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
