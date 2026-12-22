import { Hourglass } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { cn } from "@/lib/cn";
import { layananDariJenis, TITIK_LAYANAN } from "@/features/form-rm/layanan";
import type { JenisKunjungan } from "@/features/form-rm/registry";
import { potongSorot } from "./saring";

/** Potongan kecil yang dipakai bersama tampilan kartu & tabel. */

export function Sorot({ teks, kunci }: { teks: string; kunci: string }) {
  return potongSorot(teks, kunci).map((b, i) =>
    b.cocok ? (
      <mark key={i} className="rounded-[3px] bg-warning-soft text-inherit ring-1 ring-warning/30">
        {b.s}
      </mark>
    ) : (
      b.s
    ),
  );
}

export function BadgeLayanan({ jenis }: { jenis: JenisKunjungan }) {
  return (
    <Badge variant="outline">
      <span className={cn("size-1.5 rounded-full", TITIK_LAYANAN[jenis])} aria-hidden />
      {layananDariJenis(jenis)?.label}
    </Badge>
  );
}

/** Sudah didaftarkan, belum diterima ruangan tujuan di SIMRS. */
export function BadgeMenunggu() {
  return (
    <Badge variant="warning" title="Sudah didaftarkan, belum diterima ruangan tujuan di SIMRS">
      <Hourglass aria-hidden />
      Menunggu diterima
    </Badge>
  );
}

export function BadgeDirawat({ dirawat, menunggu }: { dirawat: boolean; menunggu: boolean }) {
  if (menunggu) return <BadgeMenunggu />;
  return (
    <Badge variant={dirawat ? "success" : "secondary"}>
      <span className={cn("size-1.5 rounded-full", dirawat ? "bg-success" : "bg-fg-subtle")} aria-hidden />
      {dirawat ? "Dilayani" : "Keluar"}
    </Badge>
  );
}
