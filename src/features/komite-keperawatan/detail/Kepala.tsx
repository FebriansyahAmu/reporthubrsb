import { Building2, TriangleAlert } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/shadcn/avatar";
import { Badge } from "@/components/shadcn/badge";
import { Card } from "@/components/shadcn/card";
import { cn } from "@/lib/cn";
import { KEPEGAWAIAN, PROFESI } from "@/server/modules/komite-keperawatan/komkep.constants";
import type { DetailTenaga } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { LencanaDisiplin, LencanaStatus } from "../bagian";
import { inisial, TAMPILAN_STATUS, WARNA_PROFESI } from "../tampilan";
import { MasaSip } from "./MasaSip";

/** Latar panel masa SIP, sewarna lencana statusnya. */
const LATAR = {
  success: "bg-success-soft/60",
  warning: "bg-warning-soft/60",
  info: "bg-brand-soft/60",
  danger: "bg-danger-soft/60",
  outline: "bg-muted",
} as const;

/** Siapa orangnya dan seberapa lama SIP-nya masih berlaku. */
export function Kepala({ d, onDisiplin }: { d: DetailTenaga; /** Ke tab Disiplin. */ onDisiplin: () => void }) {
  const lewat = d.hasil.bertugas && d.hasil.sip !== null && !d.hasil.sipBerlaku;
  return (
    <Card className="gap-0 py-0">
      {(d.hasil.melayaniTanpaSip || (d.hasil.dihentikan && d.hasil.bertugas)) && (
        <p data-uji="tanpa-sip" className="flex items-start gap-2 bg-danger-soft px-4 py-2.5 text-danger-ink @lg:px-5">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            <span className="font-semibold">{d.hasil.melayaniTanpaSip ? "Bertugas di unit pelayanan tanpa SIP berlaku." : "SIP tidak berlaku."}</span>{" "}
            {d.hasil.dihentikan
              ? "Tanggal SIP-nya belum habis, tetapi tidak boleh dipakai. Jangan ditugaskan melayani pasien."
              : d.hasil.sedangDiurus
                ? "Pengurusannya sedang berjalan."
                : "Pengurusannya belum dimulai."}
            {d.hasil.dihentikan && d.disiplin && (
              <>
                {" "}
                <button
                  type="button"
                  onClick={onDisiplin}
                  className="cursor-pointer rounded-sm font-medium underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Lihat tindakannya
                </button>
              </>
            )}
          </span>
        </p>
      )}
      <div className="grid gap-4 p-4 @lg:p-5 @3xl:grid-cols-2 @3xl:gap-6">
        <div className="flex min-w-0 items-start gap-3.5">
          <Avatar className="size-12 @lg:size-14" aria-hidden>
            <AvatarFallback className={cn("text-base font-semibold @lg:text-lg", WARNA_PROFESI[d.profesi])}>{inisial(d.nama)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 space-y-3">
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-balance wrap-break-word @lg:text-2xl">{d.nama}</h1>
              <p className="mt-0.5 text-sm text-muted-foreground">{d.jabatan || PROFESI[d.profesi]}</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <LencanaStatus status={d.hasil.status} className="h-6 px-2.5 text-[13px]" />
              {d.disiplin?.tindakan.some((t) => !t.selesai) && (
                <button type="button" onClick={onDisiplin} className="cursor-pointer rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:py-2.5">
                  <LencanaDisiplin className="h-6 bg-warning-soft px-2.5 text-[13px] hover:border-warning" />
                </button>
              )}
              <Badge variant="outline" className="h-6 px-2.5 text-[13px] font-normal">
                {KEPEGAWAIAN[d.kepegawaian]}
              </Badge>
              {d.unit && (
                <Badge variant="outline" className="h-auto min-h-6 px-2.5 text-[13px] font-normal whitespace-normal">
                  <Building2 className="shrink-0 text-muted-foreground" aria-hidden />
                  <span className="sr-only">Unit </span>
                  {d.unit.nama}
                  {d.rangkap && <span className="text-muted-foreground">merangkap {d.rangkap.nama}</span>}
                </Badge>
              )}
            </div>
          </div>
        </div>
        <section className={cn("min-w-0 rounded-xl px-4 py-3.5", LATAR[lewat ? "danger" : TAMPILAN_STATUS[d.hasil.status].lencana])}>
          <h2 className="text-[13px] text-muted-foreground">Masa berlaku SIP</h2>
          <MasaSip hasil={d.hasil} hariIni={d.hariIni} ambangBulan={d.ambangBulan} />
        </section>
      </div>
    </Card>
  );
}
