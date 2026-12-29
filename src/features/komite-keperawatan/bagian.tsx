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

/** Catatan disiplin seseorang di daftar; jenis tindakannya hanya di halaman orangnya. Kuning, bukan merah: merah untuk SIP. */
export function TandaDisiplin({ d, className }: { d: RingkasDisiplin; className?: string }) {
  if (d.keadaan === "BERLAKU") {
    return (
      <Badge variant="warning" className={cn("tabular-nums", className)}>
        <Scale aria-hidden />
        <span className="sr-only">Sedang menjalani tindakan disiplin, </span>
        {d.tanggal ? `s.d. ${tanggalPendek(d.tanggal)}` : "Menetap"}
      </Badge>
    );
  }
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs text-muted-foreground tabular-nums", className)}>
      <Scale className="size-3.5 shrink-0" aria-hidden />
      {d.keadaan === "BELUM" ? `Mulai ${tanggalPendek(d.tanggal!)}` : `Pernah, ${d.tahun[0]}`}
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
