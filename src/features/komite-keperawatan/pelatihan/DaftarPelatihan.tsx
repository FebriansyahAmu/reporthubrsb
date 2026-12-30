import { CalendarClock, Check } from "lucide-react";
import { Progress } from "@/components/shadcn/progress";
import { Sorot } from "@/features/form-rm/daftar-pasien/bagian";
import { cn } from "@/lib/cn";
import { selesaiSemua } from "@/server/modules/komite-keperawatan/komkep.pelatihan.aturan";
import { UNTUK } from "@/server/modules/komite-keperawatan/komkep.pelatihan.constants";
import { TandaPrioritas } from "./bagian";
import type { BarisPelatihan, HasilPelatihan } from "./saring";
import { TAMPILAN_PRIORITAS } from "./tampilan";

/** Daftar pelatihan per prioritas, merah di atas. Memilih satu menampilkan pesertanya. */
export function DaftarPelatihan({
  kelompok,
  terpilih,
  kunci,
  onPilih,
}: {
  kelompok: HasilPelatihan["kelompok"];
  terpilih: string | null;
  kunci: string;
  onPilih: (id: string) => void;
}) {
  return (
    <nav aria-label="Daftar pelatihan" data-uji="daftar-pelatihan">
      {kelompok.map((k) => (
        <section key={k.prioritas} aria-labelledby={`kelompok-${k.prioritas}`}>
          <h3
            id={`kelompok-${k.prioritas}`}
            className="sticky top-16 z-10 flex items-center gap-2 border-b bg-muted px-4 py-1.5 text-[13px] font-semibold"
          >
            <TandaPrioritas prioritas={k.prioritas} />
            {TAMPILAN_PRIORITAS[k.prioritas].label}
            <span className="ml-auto font-normal text-muted-foreground tabular-nums">
              {k.kurang > 0 ? `${k.kurang} belum dilatih` : `${k.baris.length} pelatihan`}
            </span>
          </h3>
          <ul className="divide-y border-b">
            {k.baris.map((b) => (
              <li key={b.pelatihan.id}>
                <Baris b={b} sisi={TAMPILAN_PRIORITAS[k.prioritas].sisi} terpilih={b.pelatihan.id === terpilih} kunci={kunci} onPilih={onPilih} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </nav>
  );
}

function Baris({ b, sisi, terpilih, kunci, onPilih }: { b: BarisPelatihan; sisi: string; terpilih: boolean; kunci: string; onPilih: (id: string) => void }) {
  const { pelatihan: p, hitungan: h } = b;
  const tuntas = selesaiSemua(h);
  return (
    <button
      type="button"
      data-slot="baris-pelatihan"
      data-pelatihan={p.id}
      aria-current={terpilih ? "true" : undefined}
      onClick={() => onPilih(p.id)}
      className={cn(
        "relative flex w-full cursor-pointer flex-col gap-1.5 py-2.5 pr-4 pl-5 text-left outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset pointer-coarse:py-3",
        "aria-[current]:lg:bg-teal-soft/55",
      )}
    >
      <span className={cn("absolute inset-y-1.5 left-1.5 w-1 rounded-full", sisi, tuntas && "opacity-35")} aria-hidden />
      <span className="flex items-baseline justify-between gap-3">
        <span className={cn("min-w-0 font-medium wrap-anywhere", tuntas && "text-muted-foreground")}>
          <Sorot teks={p.nama} kunci={kunci} />
        </span>
        <span className="shrink-0 text-[13px] tabular-nums">
          {h.sasaran > 0 ? (
            <>
              <span className="font-semibold">{h.SUDAH}</span>
              <span className="text-muted-foreground"> dari {h.sasaran}</span>
              <span className="sr-only"> sudah dilatih</span>
            </>
          ) : (
            <span className="text-muted-foreground">{h.TIDAK_BERSEDIA > 0 ? "Tidak bersedia" : "Belum ada orang"}</span>
          )}
        </span>
      </span>
      {h.sasaran > 0 && <Progress value={h.SUDAH} max={h.sasaran} aria-hidden className="h-1 text-teal" />}
      <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
        <span>{p.untuk === "KEDUANYA" ? "Perawat dan bidan" : UNTUK[p.untuk]}</span>
        {tuntas && (
          <span className="inline-flex items-center gap-1 font-medium text-teal-ink">
            <Check className="size-3.5" aria-hidden />
            Selesai semua
          </span>
        )}
        {h.lewatJadwal > 0 && <PerluDiperbarui jumlah={h.lewatJadwal} />}
      </span>
    </button>
  );
}

/** Masih "Dijadwalkan" padahal tahunnya sudah lewat. Ungu: merah, kuning, dan hijau milik prioritas. */
export function PerluDiperbarui({ jumlah }: { jumlah?: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-plum-ink">
      <CalendarClock className="size-3.5 shrink-0" aria-hidden />
      {jumlah === undefined ? "Jadwalnya sudah lewat, perlu diperbarui" : `${jumlah} perlu diperbarui`}
    </span>
  );
}
