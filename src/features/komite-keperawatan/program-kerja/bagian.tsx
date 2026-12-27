import { Clock3, FileWarning, LockKeyhole } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/shadcn/badge";
import { cn } from "@/lib/cn";
import { KEADAAN_JADWAL, KELOMPOK_PROKER, type KeadaanJadwal, type KelompokProker } from "@/server/modules/komite-keperawatan/komkep.proker.constants";
import type { JadwalTampil } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { tanggalPendek } from "../tampilan";
import { TAMPILAN_KEADAAN, warnaKelompok } from "./tampilan";

/** Potongan kecil yang dipakai tabel jadwal, daftar per bulan, dan panel. */

/** Nama subkomite dengan keping warnanya. null = seluruh komite. */
export function TandaKelompok({ kelompok, singkat = false, className }: { kelompok: KelompokProker | null; singkat?: boolean; className?: string }) {
  const nama = kelompok ? KELOMPOK_PROKER[kelompok] : { label: "Seluruh komite", singkat: "Seluruh komite" };
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", className)}>
      <span style={warnaKelompok(kelompok)} className="size-2.5 shrink-0 rounded-[3px] bg-(--warna)" aria-hidden />
      <span className="min-w-0">{singkat ? nama.singkat : nama.label}</span>
    </span>
  );
}

/** Yang disamarkan server tidak dibedakan antara selesai dan nihil, jadi disebut "terlaksana" saja. */
export const labelKeadaan = (j: Pick<JadwalTampil, "keadaan" | "disamarkan">): string =>
  j.disamarkan && j.keadaan === "SELESAI" ? "Terlaksana" : KEADAAN_JADWAL[j.keadaan].label;

export function LencanaKeadaan({ jadwal: j }: { jadwal: Pick<JadwalTampil, "keadaan" | "disamarkan"> }) {
  const { ikon: Ikon, lencana } = TAMPILAN_KEADAAN[j.keadaan];
  return (
    <Badge variant={lencana}>
      <Ikon aria-hidden />
      {labelKeadaan(j)}
    </Badge>
  );
}

/** Dilaksanakan setelah bulan rencananya. */
export function LencanaTerlambat() {
  return (
    <Badge variant="warning">
      <Clock3 aria-hidden />
      Terlambat dilaksanakan
    </Badge>
  );
}

/** Laporan kegiatan yang belum diunggah. */
export function LencanaLaporan({ laporan }: { laporan: JadwalTampil["laporan"] }) {
  if (!laporan || laporan.keadaan === "ADA") return null;
  const lewat = laporan.keadaan === "TERLAMBAT";
  return (
    <Badge variant={lewat ? "danger" : "warning"}>
      <FileWarning aria-hidden />
      {lewat ? `Laporan lewat batas ${tanggalPendek(laporan.batas)}` : `Laporan paling lambat ${tanggalPendek(laporan.batas)}`}
    </Badge>
  );
}

/** Bagian yang isinya tidak dibuka untuk pembaca ini. */
export function Terkunci({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p data-uji="terkunci" className={cn("flex gap-2 rounded-lg bg-muted px-3 py-2 text-[13px] text-muted-foreground", className)}>
      <LockKeyhole className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

/** Tanda satu jadwal; bentuknya membedakan keadaan, warnanya membedakan subkomite. */
export function TandaJadwal({
  keadaan,
  kelompok,
  laporan,
  className,
}: {
  keadaan: KeadaanJadwal;
  kelompok: KelompokProker | null;
  laporan?: JadwalTampil["laporan"];
  className?: string;
}) {
  const Ikon = TAMPILAN_KEADAAN[keadaan].ikon;
  const kurangLaporan = laporan && laporan.keadaan !== "ADA";
  return (
    <span
      style={warnaKelompok(kelompok)}
      className={cn(
        "relative grid size-7 shrink-0 place-items-center rounded-lg border border-transparent text-xs font-semibold tabular-nums",
        keadaan === "SELESAI" && "bg-(--warna) text-white",
        keadaan === "NIHIL" && "border-(--warna)/45 bg-(--warna)/12 text-(--warna)",
        keadaan === "BULAN_INI" && "border-2 border-(--warna) bg-(--warna)/8 text-(--warna)",
        keadaan === "TERLEWAT" && "border-danger/35 bg-danger-soft text-danger-ink",
        keadaan === "DIRENCANAKAN" && "text-(--warna)",
        keadaan === "TIDAK" && "bg-muted text-muted-foreground",
        className,
      )}
      aria-hidden
    >
      {keadaan === "NIHIL" ? (
        "0"
      ) : keadaan === "BULAN_INI" ? (
        <span className="size-2 rounded-full bg-(--warna)" />
      ) : keadaan === "DIRENCANAKAN" ? (
        <span className="size-3 rounded-full border-2 border-(--warna)/50 bg-(--warna)/10" />
      ) : (
        <Ikon className="size-4" strokeWidth={2.5} />
      )}
      {kurangLaporan && (
        <span
          className={cn("absolute -top-1 -right-1 size-2.5 rounded-full ring-2 ring-card", laporan.keadaan === "TERLAMBAT" ? "bg-danger" : "bg-warning")}
        />
      )}
    </span>
  );
}

/** Keadaan satu jadwal dalam satu kalimat, untuk pembaca layar dan tooltip. */
export function uraianJadwal(j: Pick<JadwalTampil, "keadaan" | "disamarkan" | "mulai" | "terlambat" | "laporan">): string {
  return [
    labelKeadaan(j).toLowerCase(),
    j.mulai && `dilaksanakan ${tanggalPendek(j.mulai)}`,
    j.terlambat && "terlambat dari rencana",
    j.laporan?.keadaan === "PERLU" && `laporan paling lambat ${tanggalPendek(j.laporan.batas)}`,
    j.laporan?.keadaan === "TERLAMBAT" && "laporannya lewat batas",
  ]
    .filter(Boolean)
    .join(", ");
}
