import Link from "next/link";
import { ChevronRight, CircleAlert, Eye, GitMerge, PencilLine } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { buttonVariants } from "@/components/shadcn/button";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import { STATUS } from "@/features/form-rm/daftar-pasien/Kelengkapan";
import { BukaIsianButton } from "@/features/form-rm/isian/BukaIsianButton";
import { LABEL_STATUS } from "@/features/form-rm/isian/StatusIsianBadge";
import { statusPasien } from "@/features/form-rm/kelengkapan";
import { jangkarForm, statusBerulang } from "@/features/form-rm/profil";
import type { DefinisiForm } from "@/features/form-rm/registry";
import { TAMPILAN_FORM } from "@/features/form-rm/tampilan";
import { urlIsian } from "@/features/form-rm/url";
import type { StatusFormPasien } from "@/server/modules/form-rm/form-rm.types";
import type { IsianBerulang, RingkasIsian } from "@/server/modules/form-rm/isian.types";

/** Baris diwarnai menurut status: kuning = diisi tetapi belum final, hijau = final. */
const NADA: Record<StatusFormPasien, { label: string; baris: string; ikon: string }> = {
  KOSONG: { label: "Belum diisi", baris: "", ikon: "bg-muted text-muted-foreground" },
  DRAF: { label: "Draf, belum final", baris: "bg-warning-soft/55", ikon: "bg-warning/15 text-warning" },
  FINAL: { label: "Final", baris: "bg-success-soft/45", ikon: "bg-success/15 text-success" },
};

const VARIAN_LENCANA = { success: "success", danger: "danger", warning: "warning", neutral: "outline" } as const;
const SENTUH = "pointer-coarse:h-9";

function BadgeStatus({ status, label }: { status: StatusFormPasien; label?: string }) {
  const { Ikon, varian } = STATUS[status];
  return (
    <Badge
      variant={varian}
      className={cn(
        status === "KOSONG" && "border-dashed border-border-strong text-muted-foreground",
        status === "DRAF" && "bg-card ring-1 ring-warning/35",
        status === "FINAL" && "bg-card ring-1 ring-success/35",
      )}
    >
      <Ikon aria-hidden />
      {label ?? NADA[status].label}
    </Badge>
  );
}

/** Rangka satu baris: ikon, judul, keterangan status, aksi di kanan (di bawah bila kartunya sempit). */
function Baris({
  def,
  status,
  labelStatus,
  wajib,
  meta,
  aksi,
  children,
}: {
  def: DefinisiForm;
  status: StatusFormPasien;
  labelStatus?: string;
  wajib: boolean;
  meta?: React.ReactNode;
  aksi: React.ReactNode;
  children?: React.ReactNode;
}) {
  const t = TAMPILAN_FORM[def.kode];
  const n = NADA[status];
  const id = jangkarForm(def.kode);
  return (
    <article
      id={id}
      aria-labelledby={`judul-${id}`}
      data-status={status}
      className={cn(
        "grid scroll-mt-20 grid-cols-[auto_minmax(0,1fr)] gap-x-3 px-4 py-3.5 @lg/kategori:grid-cols-[auto_minmax(0,1fr)_auto]",
        // Dituju dari segmen form wajib di sampul (#form-RM.xx).
        "target:ring-2 target:ring-ring target:ring-inset",
        n.baris,
      )}
    >
      <span className={cn("grid size-9 place-items-center rounded-lg", n.ikon)}>
        <t.ikon className="size-4.5" aria-hidden />
      </span>
      <div className="min-w-0 self-center">
        <h3 id={`judul-${id}`} className="leading-snug font-medium text-pretty">
          {t.label}
        </h3>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-muted-foreground">
          <span className="font-medium tabular-nums">{def.kode}</span>
          {wajib && <Badge className="bg-brand-soft text-brand-soft-fg">Wajib</Badge>}
          <BadgeStatus status={status} label={labelStatus} />
          {meta}
        </div>
      </div>
      <div className="col-start-2 mt-2.5 self-center empty:hidden @lg/kategori:col-start-3 @lg/kategori:mt-0">{aksi}</div>
      {children && <div className="col-start-2 -col-end-1 mt-3 min-w-0 space-y-2">{children}</div>}
    </article>
  );
}

function Catatan({ ikon, peringatan, children }: { ikon: React.ReactNode; peringatan?: boolean; children: React.ReactNode }) {
  return (
    <p
      role={peringatan ? "note" : undefined}
      className={cn("flex items-start gap-1.5 text-xs [&>svg]:mt-0.5 [&>svg]:size-3.5 [&>svg]:shrink-0", peringatan ? "text-warning-ink" : "text-muted-foreground")}
    >
      {ikon}
      <span>{children}</span>
    </p>
  );
}

const HanyaLihat = () => <span className="text-xs text-muted-foreground">Hanya lihat</span>;

/** Form satu isian per episode (mis. RM.03, RM.04). */
export function BarisForm({
  def,
  nopen,
  isian,
  wajib,
  bolehBuat,
}: {
  def: DefinisiForm;
  nopen: string;
  isian: RingkasIsian | undefined;
  wajib: boolean;
  bolehBuat: boolean;
}) {
  const status = statusPasien(isian);
  const judul = TAMPILAN_FORM[def.kode].label;
  const ada = isian && status !== "KOSONG";
  const catatan = (isian?.dariNopen || isian?.ganda) && (
    <>
      {isian.dariNopen && (
        <Catatan ikon={<GitMerge className="text-primary" aria-hidden />}>
          Dokumen bersama dari IGD (NOPEN {isian.dariNopen}). Perubahan di sini tersimpan di dokumen yang sama.
        </Catatan>
      )}
      {isian.ganda && (
        <Catatan ikon={<CircleAlert aria-hidden />} peringatan>
          Ada dua isian untuk perawatan ini: isian episode ini dan{" "}
          <Link
            href={urlIsian("pasien", { kode: def.kode, id: isian.ganda.id, nopen: isian.ganda.nopen })}
            className="font-semibold underline underline-offset-2"
          >
            isian IGD
          </Link>
          . Pengelola rekam medis perlu membatalkan salah satu.
        </Catatan>
      )}
    </>
  );
  return (
    <Baris
      def={def}
      status={status}
      wajib={wajib}
      meta={ada && <span className="tabular-nums">Diperbarui {formatDateTime(isian.updatedAt)}</span>}
      aksi={
        ada ? (
          <Link
            href={urlIsian("pasien", { kode: def.kode, id: isian.id, nopen })}
            data-slot="button"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), SENTUH)}
          >
            {status === "DRAF" ? <PencilLine data-icon="inline-start" aria-hidden /> : <Eye data-icon="inline-start" aria-hidden />}
            {status === "DRAF" ? "Lanjutkan" : "Lihat"}
            <span className="sr-only"> {judul}</span>
          </Link>
        ) : bolehBuat ? (
          <BukaIsianButton kode={def.kode} nopen={nopen} label="Isi form" untuk={judul} kecil={wajib ? "ajakan" : "biasa"} ikon="isi" className={SENTUH} />
        ) : (
          <HanyaLihat />
        )
      }
    >
      {catatan}
    </Baris>
  );
}

/** Form berulang (RM.22 per tindakan, RM.33 per rujukan, RM.50 per transfusi): semua isiannya + tombol tambah. */
export function BarisFormBerulang({
  def,
  nopen,
  daftar,
  wajib,
  bolehBuat,
}: {
  def: DefinisiForm;
  nopen: string;
  daftar: IsianBerulang[];
  wajib: boolean;
  bolehBuat: boolean;
}) {
  const t = TAMPILAN_FORM[def.kode];
  const satuan = t.berulang?.satuan ?? "kejadian";
  const status = statusBerulang(daftar);
  const draf = daftar.filter((x) => x.status === "DRAF").length;
  const ada = daftar.length > 0;
  return (
    <Baris
      def={def}
      status={status}
      labelStatus={status === "DRAF" ? `${draf} draf, belum final` : status === "FINAL" ? "Semua final" : undefined}
      wajib={wajib}
      meta={ada ? <span className="tabular-nums">{daftar.length} isian</span> : !wajib && t.berulang && <span>{t.berulang.bila}</span>}
      aksi={
        bolehBuat ? (
          <BukaIsianButton
            kode={def.kode}
            nopen={nopen}
            label={ada ? `Tambah ${satuan}` : "Isi form"}
            untuk={t.label}
            kecil={wajib && !ada ? "ajakan" : "biasa"}
            ikon={ada ? "tambah" : "isi"}
            className={SENTUH}
          />
        ) : (
          !ada && <HanyaLihat />
        )
      }
    >
      {ada && (
        <ul className="divide-y overflow-hidden rounded-lg border bg-card" aria-label={`Isian ${def.kode}`}>
          {daftar.map((x) => {
            const s = statusPasien(x);
            const { Ikon, varian } = STATUS[s];
            return (
              <li key={x.id}>
                <Link
                  href={urlIsian("pasien", { kode: def.kode, id: x.id, nopen })}
                  className="group flex items-center gap-3 px-3 py-2 transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset pointer-coarse:py-2.5"
                >
                  <span className="text-xs font-medium tabular-nums text-muted-foreground">{x.urutan}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{x.judul}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      <Badge variant={varian}>
                        <Ikon aria-hidden />
                        {LABEL_STATUS[x.status]}
                      </Badge>
                      {x.lencana && <Badge variant={VARIAN_LENCANA[x.lencana.nada]}>{x.lencana.label}</Badge>}
                      <span className="tabular-nums">{formatDateTime(x.updatedAt)}</span>
                    </span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-fg-subtle transition-colors group-hover:text-primary" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Baris>
  );
}
