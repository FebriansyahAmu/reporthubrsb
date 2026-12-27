import { Lock, LockKeyhole, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/shadcn/badge";
import { cn } from "@/lib/cn";
import { BULAN_SINGKAT } from "@/server/modules/komite-keperawatan/komkep.proker.aturan";
import { jarakTarget } from "@/server/modules/komite-keperawatan/komkep.rapat.aturan";
import { KEADAAN_RAPAT, KEADAAN_TINDAK, kelompokRapat, PENYELENGGARA, type KeadaanRapat, type KeadaanTindak, type Penyelenggara } from "@/server/modules/komite-keperawatan/komkep.rapat.constants";
import { warnaKelompok } from "../program-kerja/tampilan";
import { tanggalPendek } from "../tampilan";
import { hariSingkat, TAMPILAN_RAPAT, TAMPILAN_TINDAK } from "./tampilan";

/** Potongan kecil yang dipakai daftar, detail, dan dashboard. */

/**
 * Lembar kalender: pita bulannya berwarna penyelenggara, sama dengan warna subkomite di Program
 * Kerja. Tanggal lengkapnya selalu tertulis di dekatnya, jadi ubin ini hiasan bagi pembaca layar.
 */
export function UbinTanggal({
  tanggal,
  penyelenggara,
  redup = false,
  besar = false,
}: {
  tanggal: string;
  /** null = rapat terbatas: penyelenggaranya tidak disebut. */
  penyelenggara: Penyelenggara | null;
  /** Dibatalkan atau tersamar. */
  redup?: boolean;
  besar?: boolean;
}) {
  return (
    <span
      style={warnaKelompok(penyelenggara && kelompokRapat(penyelenggara))}
      className={cn("flex shrink-0 flex-col overflow-hidden rounded-lg border bg-background text-center leading-none", besar ? "w-15" : "w-12")}
      aria-hidden
    >
      <span className={cn("py-1 text-[11px] font-semibold", redup ? "bg-muted text-muted-foreground" : "bg-[color-mix(in_oklab,var(--warna),black_18%)] text-white")}>
        {BULAN_SINGKAT[Number(tanggal.slice(5, 7)) - 1]}
      </span>
      <span className={cn("pt-1.5 font-semibold tabular-nums", besar ? "text-2xl" : "text-lg", redup && "text-muted-foreground")}>{Number(tanggal.slice(8))}</span>
      <span className="pt-0.5 pb-1.5 text-[11px] text-muted-foreground">{hariSingkat(tanggal)}</span>
    </span>
  );
}

export function LencanaRapat({ keadaan }: { keadaan: KeadaanRapat }) {
  const { ikon: Ikon, lencana } = TAMPILAN_RAPAT[keadaan];
  return (
    <Badge variant={lencana}>
      <Ikon aria-hidden />
      {KEADAAN_RAPAT[keadaan]}
    </Badge>
  );
}

export function LencanaTerbatas() {
  return (
    <Badge variant="secondary">
      <LockKeyhole aria-hidden />
      Terbatas
    </Badge>
  );
}

export function TandaPenyelenggara({ penyelenggara: p, className }: { penyelenggara: Penyelenggara; className?: string }) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", className)}>
      <span style={warnaKelompok(kelompokRapat(p))} className="size-2.5 shrink-0 rounded-[3px] bg-(--warna)" aria-hidden />
      <span className="min-w-0">{PENYELENGGARA[p]}</span>
    </span>
  );
}

/** Target tindak lanjut beserta jaraknya dari hari ini. */
export function TargetTindak({ tindak: t, hariIni }: { tindak: { target: string; selesaiTanggal: string | null; keadaan: KeadaanTindak }; hariIni: string }) {
  const { ikon: Ikon, lencana } = TAMPILAN_TINDAK[t.keadaan];
  const teks = t.selesaiTanggal ? `Selesai ${tanggalPendek(t.selesaiTanggal)}` : jarakTarget(t.target, hariIni) || KEADAAN_TINDAK[t.keadaan];
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <Badge variant={lencana}>
        <Ikon aria-hidden />
        {teks}
        {t.keadaan === "TERLAMBAT" && <span className="sr-only"> dari targetnya</span>}
      </Badge>
      {!t.selesaiTanggal && <span className="text-[13px] text-muted-foreground tabular-nums">Target {tanggalPendek(t.target)}</span>}
    </span>
  );
}

export function PenanggungJawab({ nama, className }: { nama: string; className?: string }) {
  return (
    <span className={cn("inline-flex min-w-0 items-start gap-1.5", className)}>
      <UserRound className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
      <span className="min-w-0 wrap-anywhere">
        <span className="sr-only">Penanggung jawab: </span>
        {nama}
      </span>
    </span>
  );
}

/** Pengganti isi rapat bagi yang tidak memegang izin disiplin. */
export function KeteranganTersamar({ children }: { children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5 font-medium text-muted-foreground">
      <Lock className="size-3.5 shrink-0" aria-hidden />
      {children}
    </span>
  );
}
