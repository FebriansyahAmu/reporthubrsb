import { BadgeCheck, Check, Hourglass, Pencil, Plus, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { cn } from "@/lib/cn";
import { JENIS_PROSES, TAHAP_PROSES } from "@/server/modules/komite-keperawatan/komkep.constants";
import type { ProsesTenaga } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { lama, tanggalPanjang, waktuWita } from "../tampilan";
import { Bagian, Kosong, Lipatan, Rinci } from "./bagian";
import type { PropsBagian } from "./jenis";

const TAHAP_URUT = (Object.keys(TAHAP_PROSES) as (keyof typeof TAHAP_PROSES)[]).filter((t) => t !== "BELUM_DIRINCI");

export function KartuPengurusan({ d, boleh, buka }: PropsBagian) {
  const { proses } = d;
  return (
    <Bagian
      judul="Pengurusan SIP"
      ikon={Hourglass}
      warna="biru"
      uji="pengurusan"
      tanda={proses && <Badge variant="info">{JENIS_PROSES[proses.jenis]}</Badge>}
      aksi={
        boleh.ubah && (
          <Button size="sm" variant="outline" className="pointer-coarse:h-11" onClick={() => buka({ dialog: "proses" })}>
            {proses ? <Pencil data-icon="inline-start" aria-hidden /> : <Plus data-icon="inline-start" aria-hidden />}
            {proses ? "Perbarui" : "Mulai pengurusan"}
          </Button>
        )
      }
    >
      <div className="space-y-4">
        {proses ? (
          <>
            <Tahap p={proses} onPilih={boleh.ubah ? (tahap) => buka({ dialog: "proses", tahap }) : undefined} />
            <Rincian p={proses} hariIni={d.hariIni} />
            {boleh.ubah && (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" className="pointer-coarse:h-11" onClick={() => buka({ dialog: "izin", jenis: "SIP" })}>
                  <BadgeCheck data-icon="inline-start" aria-hidden />
                  SIP sudah terbit
                </Button>
                <Button size="sm" variant="ghost" className="text-muted-foreground pointer-coarse:h-11" onClick={() => buka({ dialog: "batal-proses", proses })}>
                  Batalkan pengurusan
                </Button>
              </div>
            )}
          </>
        ) : (
          <Kosong ikon={Hourglass} judul="Tidak ada yang sedang diurus" />
        )}
        {d.prosesSelesai.length > 0 && (
          <Lipatan judul="Pengurusan sebelumnya" jumlah={d.prosesSelesai.length} uji="proses-lama">
            <ul className="space-y-2">
              {d.prosesSelesai.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  {JENIS_PROSES[p.jenis]}
                  <Badge variant={p.tahap === "TERBIT" ? "success" : "outline"}>{p.tahap === "TERBIT" ? "Terbit" : "Dibatalkan"}</Badge>
                  {p.selesaiAt && <span className="text-[13px] text-muted-foreground">{waktuWita(p.selesaiAt)}</span>}
                </li>
              ))}
            </ul>
          </Lipatan>
        )}
      </div>
    </Bagian>
  );
}

/** Tahap dari atas ke bawah. Tahap lain bisa diklik: formulirnya terbuka dengan tahap itu terpilih. */
function Tahap({ p, onPilih }: { p: ProsesTenaga; onPilih?: (tahap: string) => void }) {
  const kini = TAHAP_URUT.findIndex((t) => t === p.tahap);
  return (
    <div>
      {kini < 0 && <p className="mb-2 text-muted-foreground">Tahapnya belum dicatat.{onPilih && " Klik tahap yang sedang dijalani."}</p>}
      <ol>
        {TAHAP_URUT.map((t, i) => {
          const lewat = i < kini;
          const isi = (
            <>
              <span
                className={cn(
                  "grid size-6 shrink-0 place-content-center rounded-full border text-xs font-medium tabular-nums",
                  lewat && "border-primary bg-primary text-primary-foreground",
                  i === kini && "border-primary bg-card text-primary ring-3 ring-primary/20",
                  i > kini && "bg-card text-muted-foreground",
                )}
              >
                {lewat ? <Check className="size-3.5" aria-label="Sudah lewat" /> : i + 1}
              </span>
              <span className={cn("min-w-0 pt-0.5", i === kini ? "font-medium" : "text-muted-foreground")}>{TAHAP_PROSES[t]}</span>
            </>
          );
          const baris = "relative flex w-full items-start gap-3 rounded-lg px-1.5 py-1.5 text-left";
          return (
            <li
              key={t}
              aria-current={i === kini ? "step" : undefined}
              className={cn("relative not-last:before:absolute not-last:before:top-7 not-last:before:-bottom-2 not-last:before:left-4.5 not-last:before:w-0.5 not-last:before:-translate-x-1/2", lewat ? "before:bg-primary" : "before:bg-border")}
            >
              {onPilih && i !== kini ? (
                <button
                  type="button"
                  title="Ubah ke tahap ini"
                  onClick={() => onPilih(t)}
                  className={cn(baris, "cursor-pointer outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:min-h-11 [&:hover>span]:text-foreground", lewat && "[&:hover>span:first-child]:text-primary-foreground")}
                >
                  <span className="sr-only">Ubah ke tahap </span>
                  {isi}
                </button>
              ) : (
                <div className={baris}>{isi}</div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Rincian({ p, hariIni }: { p: ProsesTenaga; hariIni: string }) {
  const lewatTarget = p.target !== null && p.target < hariIni;
  return (
    <>
      {(p.mulai || p.target) && (
        <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] gap-x-4 gap-y-2.5 rounded-lg bg-muted/70 px-3.5 py-3">
          {p.mulai && (
            <Rinci label="Mulai diurus">
              {tanggalPanjang(p.mulai)}
              {p.mulai < hariIni && <span className="block text-[13px] text-muted-foreground">{lama(p.mulai, hariIni)} berjalan</span>}
            </Rinci>
          )}
          {p.target && (
            <Rinci label="Target selesai">
              {tanggalPanjang(p.target)}
              {lewatTarget && (
                <Badge variant="danger" className="mt-0.5 flex">
                  Lewat {lama(p.target, hariIni)}
                </Badge>
              )}
            </Rinci>
          )}
        </dl>
      )}
      {p.kendala && (
        <div className="flex items-start gap-2 rounded-lg bg-warning-soft px-3 py-2.5 text-warning-ink">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p className="min-w-0 wrap-anywhere whitespace-pre-line">
            <span className="font-medium">Kendala: </span>
            {p.kendala}
          </p>
        </div>
      )}
    </>
  );
}
