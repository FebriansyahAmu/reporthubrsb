import { CircleCheck, CircleDashed, PencilLine } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { cn } from "@/lib/cn";
import { TAMPILAN_FORM } from "@/features/form-rm/tampilan";
import type { FormRmKelengkapan, StatusFormPasien } from "@/server/modules/form-rm/form-rm.types";

type Formulir = FormRmKelengkapan["formulir"][number];

/** Rupa status form (ikon + teks + warna), dipakai daftar pasien dan halaman pasien. */
export const STATUS: Record<StatusFormPasien, { teks: string; segmen: string; varian: "success" | "warning" | "outline"; Ikon: typeof CircleCheck }> = {
  FINAL: { teks: "final", segmen: "bg-success", varian: "success", Ikon: CircleCheck },
  DRAF: { teks: "draf", segmen: "bg-warning", varian: "warning", Ikon: PencilLine },
  KOSONG: { teks: "belum diisi", segmen: "bg-border-strong", varian: "outline", Ikon: CircleDashed },
};

/** Kesimpulan kelengkapan form wajib satu pasien (ikon + teks, bukan warna saja). */
export function BadgeKelengkapan({ k }: { k: FormRmKelengkapan }) {
  if (k.total === 0) return <Badge variant="outline" className="text-muted-foreground">Tanpa form wajib</Badge>;
  if (k.lengkap)
    return (
      <Badge variant="success">
        <CircleCheck aria-hidden /> Lengkap
      </Badge>
    );
  if (k.terisi === 0)
    return (
      <Badge variant="danger">
        <CircleDashed aria-hidden /> Belum diisi
      </Badge>
    );
  return (
    <Badge variant="warning" className="tabular-nums">
      <PencilLine aria-hidden /> {k.final} dari {k.total} final
    </Badge>
  );
}

/** Satu segmen per form wajib, warna menurut statusnya; rinciannya dibaca lewat label. */
export function SegmenWajib({ k }: { k: FormRmKelengkapan }) {
  const wajib = k.formulir.filter((f) => f.wajib);
  if (wajib.length === 0) return null;
  return (
    <span
      role="img"
      aria-label={`Form wajib: ${wajib.map((f) => `${f.kode} ${STATUS[f.status].teks}`).join(", ")}`}
      className="flex gap-1"
    >
      {wajib.map((f) => (
        <span key={f.kode} className={cn("h-1.5 flex-1 rounded-full", STATUS[f.status].segmen)} />
      ))}
    </span>
  );
}

/** Form yang perlu ditampilkan: semua yang wajib + yang tidak wajib tetapi sudah diisi. */
export const formTampil = (k: FormRmKelengkapan): Formulir[] => k.formulir.filter((f) => f.wajib || f.status !== "KOSONG");

/** Daftar form pasien sebagai badge kecil berikon; nama lengkap form di `title` dan teks pembaca layar. */
export function DaftarForm({ formulir, className }: { formulir: Formulir[]; className?: string }) {
  if (formulir.length === 0) return null;
  return (
    <ul className={cn("flex flex-wrap gap-1", className)}>
      {formulir.map((f) => {
        const s = STATUS[f.status];
        const nama = TAMPILAN_FORM[f.kode].label;
        return (
          <li key={f.kode} className="flex">
            <Badge
              variant={s.varian}
              title={`${nama}: ${s.teks}${f.wajib ? "" : " (tidak wajib)"}`}
              className={cn("tabular-nums", f.status === "KOSONG" && "border-dashed border-border-strong text-muted-foreground")}
            >
              <s.Ikon aria-hidden />
              {f.kode}
              <span className="sr-only">
                {" "}
                {nama}, {s.teks}
                {f.wajib ? "" : ", tidak wajib"}
              </span>
            </Badge>
          </li>
        );
      })}
    </ul>
  );
}
