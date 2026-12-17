import { TriangleAlert } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { cn } from "@/lib/cn";
import { STATUS_KREDENSIAL, type StatusKredensial } from "@/server/modules/komite-keperawatan/komkep.constants";
import { TAMPILAN_STATUS } from "./tampilan";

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

/** Penanda yang berdiri di luar status (PRD §4). */
export function TandaTanpaSip({ className }: { className?: string }) {
  return (
    <p className={cn("flex items-center gap-1 text-xs font-medium text-danger-ink", className)}>
      <TriangleAlert className="size-3.5 shrink-0 text-danger" aria-hidden />
      Melayani tanpa SIP
    </p>
  );
}
