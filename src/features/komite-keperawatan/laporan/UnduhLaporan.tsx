"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, Download, FileSpreadsheet, FileText, Loader2, PenLine, type LucideIcon } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/shadcn/dropdown-menu";
import { useToast } from "@/components/ui/Toast";
import { downloadFromEndpoint } from "@/lib/download";
import type { SaringDasbor } from "@/server/modules/komite-keperawatan/komkep.dasbor";
import { API_EKSPOR, parameterSaring } from "./alamat";

const BUTIR = "items-start gap-2 py-1.5 pointer-coarse:py-2.5";
/** Kotaknya selalu tampak: tanpa itu, pilihan yang belum dicentang terlihat seperti tombol biasa. */
const CENTANG =
  "py-1.5 pointer-coarse:py-2.5 [&>span:first-child]:size-4 [&>span:first-child]:rounded-[4px] [&>span:first-child]:border [&>span:first-child]:border-muted-foreground/60 data-checked:[&>span:first-child]:border-primary data-checked:[&>span:first-child]:bg-primary [&_svg]:size-3 [&_svg]:text-primary-foreground!";
const FORMAT: { kode: "pdf" | "xlsx"; label: string; arti: string; ikon: LucideIcon; warna: string }[] = [
  { kode: "pdf", label: "PDF", arti: "Siap cetak dan ditandatangani", ikon: FileText, warna: "text-danger" },
  { kode: "xlsx", label: "Excel", arti: "Tabel lengkap, bisa diolah lagi", ikon: FileSpreadsheet, warna: "text-success" },
];

/** Menu unduh. Pilihan isinya hanya tampil bagi yang berhak; server memeriksanya lagi. */
export function UnduhLaporan({
  tahun,
  saring,
  boleh,
  isiPenandatangan,
}: {
  tahun: number;
  saring: SaringDasbor;
  boleh: { nama: boolean; disiplin: boolean };
  /** Nama penandatangannya masih kosong dan pembacanya boleh mengisinya. */
  isiPenandatangan: boolean;
}) {
  const toast = useToast();
  const [nama, setNama] = useState(false);
  const [disiplin, setDisiplin] = useState(true);
  const [sibuk, setSibuk] = useState(false);

  async function unduh(format: "pdf" | "xlsx") {
    setSibuk(true);
    const q = new URLSearchParams({ tahun: String(tahun), ...parameterSaring(saring), format });
    if (boleh.nama && nama) q.set("nama", "1");
    if (boleh.disiplin && !disiplin) q.set("disiplin", "0");
    try {
      const { filename } = await downloadFromEndpoint(`${API_EKSPOR}?${q}`, `Laporan ${tahun}.${format}`);
      toast.success("Laporan diunduh", filename);
    } catch (e) {
      toast.error("Laporan belum terunduh", e instanceof TypeError || !(e instanceof Error) ? "Server tidak bisa dihubungi. Coba lagi." : e.message);
    } finally {
      setSibuk(false);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button size="sm" className="pointer-coarse:h-11" disabled={sibuk} focusableWhenDisabled>
            {sibuk ? <Loader2 data-icon="inline-start" className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Download data-icon="inline-start" aria-hidden />}
            {sibuk ? "Menyiapkan" : "Unduh"}
            {!sibuk && <ChevronDown data-icon="inline-end" aria-hidden />}
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="tema-netral w-64">
        {(boleh.nama || boleh.disiplin) && (
          <>
            <DropdownMenuGroup>
              <DropdownMenuLabel>Sertakan</DropdownMenuLabel>
              {boleh.nama && (
                <DropdownMenuCheckboxItem checked={nama} onCheckedChange={setNama} className={CENTANG}>
                  Lampiran nama
                </DropdownMenuCheckboxItem>
              )}
              {boleh.disiplin && (
                <DropdownMenuCheckboxItem checked={disiplin} onCheckedChange={setDisiplin} className={CENTANG}>
                  Bagian disiplin, tanpa nama
                </DropdownMenuCheckboxItem>
              )}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuGroup>
          <DropdownMenuLabel>Unduh sebagai</DropdownMenuLabel>
          {FORMAT.map((f) => (
            <DropdownMenuItem key={f.kode} className={BUTIR} onClick={() => unduh(f.kode)}>
              <f.ikon className={`mt-0.5 ${f.warna}`} aria-hidden />
              <span>
                <span className="block font-medium">{f.label}</span>
                <span className="block text-xs text-muted-foreground">{f.arti}</span>
              </span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        {isiPenandatangan && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem className={BUTIR} render={<Link href="/komite-keperawatan/pengaturan" />}>
              <PenLine className="mt-0.5" aria-hidden />
              Isi nama penandatangan
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
