import { Scale, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { cn } from "@/lib/cn";
import { STATUS_KREDENSIAL, type StatusKredensial } from "@/server/modules/komite-keperawatan/komkep.constants";
import type { RingkasDisiplin } from "@/server/modules/komite-keperawatan/komkep.disiplin.aturan";
import { TAMPILAN_STATUS, tanggalPendek } from "./tampilan";

/** Potongan kecil yang dipakai daftar dan detail. */

export function LencanaStatus({ status, className }: { status: StatusKredensial; className?: string }) {
  const { ikon: Ikon, lencana } = TAMPILAN_STATUS[status];
  return (
    <Badge variant={lencana} className={className}>
      <Ikon aria-hidden />
      {STATUS_KREDENSIAL[status].label}
    </Badge>
  );
}

/** Lencana orang yang tindakan disiplinnya belum selesai. Kuning, bukan merah: merah untuk SIP. */
export function LencanaDisiplin({ className }: { className?: string }) {
  return (
    <Badge variant="outline" className={cn("border-warning/60 bg-background text-warning-ink", className)}>
      <Scale aria-hidden />
      Tindakan disiplin
    </Badge>
  );
}

/** Catatan disiplin seseorang di daftar; tindakannya sendiri hanya di halaman orangnya. */
export function TandaDisiplin({ d, className }: { d: RingkasDisiplin; className?: string }) {
  if (d.berjalan) {
    return (
      <span className={cn("inline-flex flex-col items-start gap-0.5", className)}>
        <LencanaDisiplin />
        <span className="text-xs text-muted-foreground tabular-nums">{tanggalPendek(d.berjalan)}</span>
      </span>
    );
  }
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs text-muted-foreground tabular-nums", className)}>
      <Scale className="size-3.5 shrink-0" aria-hidden />
      Pernah, {d.tahun[0]}
      <span className="sr-only"> (tindakan disiplin)</span>
    </span>
  );
}

/** Penanda yang berdiri di luar status (PRD §4). */
export function TandaTanpaSip({ className }: { className?: string }) {
  return (
    <p className={cn("flex items-center gap-1 text-xs font-medium text-danger-ink", className)}>
      <TriangleAlert className="size-3.5 shrink-0 text-danger" aria-hidden />
      Melayani tanpa SIP
    </p>
  );
}
