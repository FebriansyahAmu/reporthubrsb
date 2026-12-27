"use client";

import { BadgeCheck, CalendarX2, CircleCheck, CircleDashed, ListOrdered, NotebookPen, Printer } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/shadcn/button";
import { Card } from "@/components/shadcn/card";
import { cn } from "@/lib/cn";
import type { RapatTampil } from "@/server/modules/komite-keperawatan/komkep.rapat.service";
import { waktuWita } from "../tampilan";

type Langkah = { label: string; beres: boolean; onBuka?: () => void };

const Bilah = ({ className, children }: { className?: string; children: ReactNode }) => (
  <Card size="sm" data-uji="langkah" className={cn("@container flex-row flex-wrap items-center gap-x-4 gap-y-2.5 px-4", className)}>
    {children}
  </Card>
);

/** Yang harus dikerjakan sekarang menurut keadaan rapatnya: persiapan, hasil, atau penetapan. */
export function LangkahRapat({
  rapat: r,
  bolehUbah,
  onHasil,
  onPeserta,
  onTetapkan,
}: {
  rapat: RapatTampil;
  bolehUbah: boolean;
  onHasil: () => void;
  onPeserta: () => void;
  onTetapkan: () => void;
}) {
  if (r.dibatalkan) {
    return (
      <Bilah className="bg-muted">
        <CalendarX2 className="size-5 shrink-0 text-muted-foreground" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="font-medium">
            Dibatalkan {waktuWita(r.dibatalkan.at)}
            {r.dibatalkan.oleh && <span className="font-normal text-muted-foreground"> oleh {r.dibatalkan.oleh}</span>}
          </p>
          {r.dibatalkan.alasan && <p className="whitespace-pre-line wrap-anywhere">{r.dibatalkan.alasan}</p>}
        </div>
      </Bilah>
    );
  }
  if (r.ditetapkan) {
    return (
      <Bilah className="bg-success-soft text-success-ink ring-success/25">
        <BadgeCheck className="size-5 shrink-0" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="font-medium">
            Notula ditetapkan {waktuWita(r.ditetapkan.at)}
            {r.ditetapkan.oleh && <span className="font-normal"> oleh {r.ditetapkan.oleh}</span>}
          </p>
          {!r.adaPindaian && (
            <p className="flex items-start gap-1.5">
              <Printer className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              Berikutnya: cetak, tanda tangani, lalu unggah pindaiannya di bagian Dokumen.
            </p>
          )}
        </div>
      </Bilah>
    );
  }

  const nanti = r.tanggal > r.hariIni;
  const langkah: Langkah[] = nanti
    ? [
        { label: r.agenda.length > 0 ? `${r.agenda.length} pokok agenda` : "Tulis agendanya", beres: r.agenda.length > 0, onBuka: onHasil },
        { label: r.peserta.length > 0 ? `${r.peserta.length} peserta diundang` : "Pilih pesertanya", beres: r.peserta.length > 0, onBuka: onPeserta },
      ]
    : r.syarat.map((s) => ({ label: s.label, beres: s.beres, onBuka: s.kunci === "peserta" && r.peserta.length === 0 ? onPeserta : onHasil }));

  return (
    <Bilah>
      <h2 className="font-semibold">{nanti ? "Persiapan" : "Menuju notula"}</h2>
      <ul className="flex min-w-0 flex-1 flex-wrap gap-x-4 gap-y-1.5 @max-2xl:basis-full">
        {langkah.map((s) => {
          const Ikon = s.beres ? CircleCheck : CircleDashed;
          const isi = (
            <>
              <Ikon className={cn("size-4 shrink-0", s.beres ? "text-success" : "text-warning")} aria-hidden />
              <span className="sr-only">{s.beres ? "Sudah: " : "Belum: "}</span>
              {s.label}
            </>
          );
          return (
            <li key={s.label} data-beres={s.beres}>
              {bolehUbah && !s.beres ? (
                <Button variant="link" className="h-auto gap-1.5 p-0 text-foreground underline decoration-border-strong hover:text-primary pointer-coarse:h-11" onClick={s.onBuka}>
                  {isi}
                </Button>
              ) : (
                <span className="flex items-center gap-1.5 text-muted-foreground">{isi}</span>
              )}
            </li>
          );
        })}
      </ul>
      {bolehUbah && (
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" variant={nanti || !r.bisaDitetapkan ? "default" : "outline"} className="pointer-coarse:h-11" onClick={onHasil}>
            {nanti ? <ListOrdered data-icon="inline-start" aria-hidden /> : <NotebookPen data-icon="inline-start" aria-hidden />}
            {nanti ? (r.agenda.length > 0 ? "Ubah agenda" : "Tulis agenda") : r.agenda.some((a) => a.pembahasan || a.keputusan) ? "Ubah hasil" : "Isi hasil"}
          </Button>
          {!nanti && (
            <Button size="sm" variant={r.bisaDitetapkan ? "default" : "outline"} disabled={!r.bisaDitetapkan} className="pointer-coarse:h-11" onClick={onTetapkan}>
              <BadgeCheck data-icon="inline-start" aria-hidden />
              Tetapkan notula
            </Button>
          )}
        </div>
      )}
      {!nanti && bolehUbah && (
        <p className="basis-full text-[13px] text-muted-foreground">
          {r.adaPindaian
            ? "Pindaian notula bertanda tangan sudah ada, jadi notulanya bisa ditetapkan tanpa mengetik ulang isinya."
            : "Notula kertasnya sudah ada? Unggah pindaiannya di bagian Dokumen; isinya tidak perlu diketik ulang."}
        </p>
      )}
    </Bilah>
  );
}
