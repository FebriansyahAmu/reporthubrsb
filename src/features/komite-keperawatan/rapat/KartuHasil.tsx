import { Gavel } from "lucide-react";
import { CardContent } from "@/components/shadcn/card";
import type { RapatTampil } from "@/server/modules/komite-keperawatan/komkep.rapat.service";
import { KartuBagian } from "./KartuBagian";

/** Agenda beserta pembahasan dan keputusannya. */
export function KartuHasil({ rapat: r }: { rapat: RapatTampil }) {
  const nanti = r.tanggal > r.hariIni;
  return (
    <KartuBagian judul={nanti ? "Agenda" : "Hasil rapat"} uji="hasil" keterangan={r.notulis && `Notulis ${r.notulis}`} className={r.agenda.length > 0 ? "pb-0" : undefined}>
      {r.agenda.length === 0 ? (
        <CardContent className="text-muted-foreground">{r.adaPindaian ? "Isinya ada di pindaian notula, di bagian Dokumen." : "Belum ada agenda yang dicatat."}</CardContent>
      ) : (
        <ol className="divide-y border-t">
          {r.agenda.map((a, i) => (
            <li key={a.id} data-agenda={i + 1} className="flex gap-3 px-4 py-3">
              <span className="grid size-6 shrink-0 place-items-center rounded-md bg-primary/10 text-[13px] font-semibold text-teal-ink tabular-nums">{i + 1}</span>
              <div className="min-w-0 flex-1 space-y-2 pt-0.5">
                <h3 className="leading-snug font-semibold wrap-anywhere">{a.pokok}</h3>
                {a.pembahasan && <p className="max-w-prose whitespace-pre-line wrap-anywhere">{a.pembahasan}</p>}
                {a.keputusan && (
                  <div className="flex max-w-prose gap-2 rounded-lg bg-teal-soft px-3 py-2">
                    <Gavel className="mt-0.5 size-4 shrink-0 text-teal-ink" aria-hidden />
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-teal-ink">Keputusan</p>
                      <p className="whitespace-pre-line wrap-anywhere">{a.keputusan}</p>
                    </div>
                  </div>
                )}
                {!nanti && !a.pembahasan && !a.keputusan && <p className="text-[13px] text-muted-foreground">Belum ada pembahasan.</p>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </KartuBagian>
  );
}
