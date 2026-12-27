"use client";

import { Download, EllipsisVertical, Eye, FilePenLine, Trash2 } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/shadcn/dropdown-menu";
import type { BerkasTampil } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { API_DOKUMEN } from "../program-kerja/tampilan";

const BUTIR = "gap-2 pointer-coarse:py-2.5";

/** Tindakan untuk satu dokumen. Yang tidak diizinkan tidak ditampilkan. */
export function MenuDokumen({
  dokumen: d,
  onLihat,
  onUbah,
  onHapus,
}: {
  dokumen: BerkasTampil;
  onLihat: () => void;
  onUbah?: () => void;
  onHapus?: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button size="icon-sm" variant="ghost" aria-label={`Tindakan untuk ${d.judul}`} className="shrink-0 text-muted-foreground pointer-coarse:size-11">
            <EllipsisVertical aria-hidden />
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="tema-netral w-48">
        <DropdownMenuItem className={BUTIR} onClick={onLihat}>
          <Eye aria-hidden />
          Lihat
        </DropdownMenuItem>
        <DropdownMenuItem className={BUTIR} render={<a href={`${API_DOKUMEN}/${d.id}?mode=unduh`} />}>
          <Download aria-hidden />
          Unduh
        </DropdownMenuItem>
        {onUbah && (
          <DropdownMenuItem className={BUTIR} onClick={onUbah}>
            <FilePenLine aria-hidden />
            Ubah keterangan
          </DropdownMenuItem>
        )}
        {onHapus && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" className={BUTIR} onClick={onHapus}>
              <Trash2 aria-hidden />
              Hapus
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
