"use client";

import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CircleCheck,
  CirclePlus,
  FilePenLine,
  LayoutTemplate,
  ListChecks,
  RotateCw,
  SearchIcon,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Checkbox } from "@/components/shadcn/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/shadcn/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/shadcn/empty";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/shadcn/input-group";
import { RadioGroup, RadioGroupItem } from "@/components/shadcn/radio-group";
import { Skeleton } from "@/components/shadcn/skeleton";
import { useToast } from "@/components/ui/Toast";
import { apiGet } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { useTerkunci } from "@/features/form-rm/isian/kunci";
import { muatSatuLembar, type TabelInformasi } from "./informasi";
import {
  cocokTemplate,
  kelompokkanTemplate,
  pilihanAwal,
  rencanaTemplate,
  terapkanTemplate,
  type BarisRencana,
  type FormTemplate,
  type IdTemplate,
  type IsiTemplate,
  type StatusBarisTemplate,
  type TemplateInformasi as Template,
} from "./template";

/* ------------------------------------------------------------- muat data */

type Muat = { status: "memuat" } | { status: "siap"; template: Template[] } | { status: "gagal" };

/** Dimuat sekali per formulir & dipakai bersama (buka/tutup dialog tak memuat ulang). */
const UMUR_MS = 5 * 60_000;
const simpanan = new Map<FormTemplate, { janji: Promise<Template[]>; sejak: number }>();

function ambilTemplate(form: FormTemplate): Promise<Template[]> {
  const ada = simpanan.get(form);
  if (ada && Date.now() - ada.sejak <= UMUR_MS) return ada.janji;
  const janji = apiGet<Template[]>(`/api/form-rm/template-informasi?form=${encodeURIComponent(form)}`);
  // Gagal → jangan disimpan, agar "Coba lagi" benar-benar meminta ulang.
  janji.catch(() => {
    if (simpanan.get(form)?.janji === janji) simpanan.delete(form);
  });
  simpanan.set(form, { janji, sejak: Date.now() });
  return janji;
}

function useDaftarTemplate(form: FormTemplate) {
  const [muat, setMuat] = useState<Muat>({ status: "memuat" });
  const [percobaan, setPercobaan] = useState(0);
  useEffect(() => {
    let hidup = true;
    ambilTemplate(form).then(
      (template) => hidup && setMuat({ status: "siap", template }),
      () => hidup && setMuat({ status: "gagal" }),
    );
    return () => {
      hidup = false;
    };
  }, [form, percobaan]);
  const ulang = () => {
    setMuat({ status: "memuat" });
    setPercobaan((n) => n + 1);
  };
  return { muat, ulang };
}

/* ------------------------------------------------------------ pemicu */

/**
 * Ajakan "Isi cepat dari template tindakan" di atas tabel PEMBERIAN INFORMASI
 * (RM.22). Template mengisi baris 3–10 & Lain-lain; diagnosis tetap per pasien.
 * Tersembunyi saat isian terkunci (baca-saja).
 */
export function TemplateInformasi({
  form,
  informasi,
  onTerapkan,
}: {
  form: FormTemplate;
  informasi: TabelInformasi;
  /** Terapkan baris terpilih (`pilih`) dari `isi` template ke form. */
  onTerapkan: (isi: IsiTemplate, pilih: IdTemplate[]) => void;
}) {
  const terkunci = useTerkunci();
  const [buka, setBuka] = useState(false);
  const cariRef = useRef<HTMLInputElement>(null);
  const idKet = useId();
  if (terkunci) return null;
  return (
    <Dialog open={buka} onOpenChange={setBuka}>
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[var(--radius-md)] border border-brand/25 bg-brand-soft/50 px-3 py-2.5">
        <LayoutTemplate className="size-5 shrink-0 text-brand" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-fg">Isi cepat dari template tindakan</p>
          <p id={idKet} className="text-xs text-fg-muted [text-wrap:pretty]">
            Mengisi baris 3–10 dengan penjelasan baku per tindakan. Diagnosis tetap diisi sesuai pasien.
          </p>
        </div>
        <DialogTrigger
          render={<Button type="button" variant="outline" size="sm" aria-describedby={idKet} className="pointer-coarse:h-9" />}
        >
          <LayoutTemplate data-icon="inline-start" aria-hidden />
          Pilih template
        </DialogTrigger>
      </div>
      {/* Isi hanya di-mount saat terbuka (Portal Base UI): data dimuat & keadaan direset per buka. */}
      <DialogContent initialFocus={cariRef} className="gap-3 sm:max-w-4xl md:h-[min(46rem,calc(100dvh-2rem))]">
        <IsiDialog
          form={form}
          informasi={informasi}
          cariRef={cariRef}
          onTutup={() => setBuka(false)}
          onTerapkan={(isi, pilih) => {
            onTerapkan(isi, pilih);
            setBuka(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------ dialog */

/**
 * Dialog dua panel: kiri = cari & pilih template (dikelompokkan), kanan =
 * pratinjau per baris dengan centang. Baris yang sudah berisi TIDAK dicentang
 * bawaan (isi petugas tak tertimpa diam-diam). Di layar sempit dua panel jadi
 * dua langkah (daftar → pratinjau). Diterapkan hanya lewat tombol Terapkan.
 */
function IsiDialog({
  form,
  informasi,
  cariRef,
  onTutup,
  onTerapkan,
}: {
  form: FormTemplate;
  informasi: TabelInformasi;
  /** Kolom cari = fokus awal dialog. */
  cariRef: React.RefObject<HTMLInputElement | null>;
  onTutup: () => void;
  onTerapkan: (isi: IsiTemplate, pilih: IdTemplate[]) => void;
}) {
  const id = useId();
  const toast = useToast();
  const { muat, ulang } = useDaftarTemplate(form);
  const [cari, setCari] = useState("");
  const [kode, setKode] = useState<string | null>(null);
  const [pilih, setPilih] = useState<Set<IdTemplate>>(new Set());
  const [pesan, setPesan] = useState("");

  const daftar = muat.status === "siap" ? muat.template : null;
  const hasil = useMemo(() => (daftar ?? []).filter((t) => cocokTemplate(t, cari)), [daftar, cari]);
  const kelompok = useMemo(() => kelompokkanTemplate(hasil), [hasil]);
  const terpilih = daftar?.find((t) => t.kode === kode) ?? null;
  const rencana = useMemo(() => (terpilih ? rencanaTemplate(informasi, terpilih.isi) : []), [terpilih, informasi]);
  const jumlah = rencana.filter((b) => b.status !== "sama" && pilih.has(b.id)).length;
  const muatLembar = terpilih ? muatSatuLembar(terapkanTemplate(informasi, terpilih.isi, pilih)) : true;

  function pilihTemplate(k: string) {
    const t = daftar?.find((x) => x.kode === k);
    if (!t) return;
    setKode(k);
    setPilih(pilihanAwal(rencanaTemplate(informasi, t.isi)));
    setPesan("");
  }

  function ubahPilih(baris: IdTemplate, centang: boolean) {
    setPilih((p) => {
      const n = new Set(p);
      if (centang) n.add(baris);
      else n.delete(baris);
      return n;
    });
    setPesan("");
  }

  function terapkan(e: FormEvent) {
    e.preventDefault();
    if (!terpilih) return;
    if (jumlah === 0) {
      setPesan("Centang minimal satu baris yang ingin diisi.");
      return;
    }
    onTerapkan(terpilih.isi, [...pilih]);
    toast.success(
      "Template diterapkan",
      `${jumlah} baris diisi dari “${terpilih.nama}”. Sesuaikan dengan kondisi pasien sebelum dijelaskan.`,
    );
  }

  const idForm = `${id}-form`;
  const idJudul = `${id}-judul`;

  return (
    <>
      <DialogHeader>
        <DialogTitle>Template isi informasi</DialogTitle>
        <DialogDescription>
          Pilih tindakan, periksa baris yang akan diisi, lalu terapkan. Isinya tetap bisa diubah setelah diterapkan.
        </DialogDescription>
      </DialogHeader>

      <div className="grid min-h-0 flex-1 gap-4 md:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]">
        {/* ------------------------------------------------ daftar */}
        <section aria-label="Daftar template" className={cn("flex min-h-0 flex-col gap-2", terpilih && "max-md:hidden")}>
          <search>
            <InputGroup className="h-9">
              <InputGroupAddon>
                <SearchIcon aria-hidden />
              </InputGroupAddon>
              <InputGroupInput
                ref={cariRef}
                type="search"
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                placeholder="Cari tindakan, mis. sesar, hernia"
                aria-label="Cari template tindakan"
                aria-describedby={`${id}-jumlah`}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="search"
              />
            </InputGroup>
          </search>
          <p id={`${id}-jumlah`} aria-live="polite" className="px-0.5 text-xs text-fg-muted">
            {muat.status === "siap" ? (cari.trim() ? `${hasil.length} template cocok` : `${hasil.length} template`) : "\u00a0"}
          </p>

          <div className="-mx-1 min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 max-md:max-h-[50dvh]">
            {muat.status === "memuat" && <MemuatDaftar />}
            {muat.status === "gagal" && <GagalMuat onUlang={ulang} />}
            {muat.status === "siap" && daftar!.length === 0 && (
              <KosongInfo ikon={LayoutTemplate} judul="Belum ada template" ket="Template belum disiapkan. Hubungi Instalasi Rekam Medis." />
            )}
            {muat.status === "siap" && daftar!.length > 0 && hasil.length === 0 && (
              <KosongInfo ikon={SearchIcon} judul="Tidak ada yang cocok" ket="Coba kata lain, mis. nama awam tindakan (“sesar”, “usus buntu”)." />
            )}
            {hasil.length > 0 && (
              <RadioGroup aria-label="Template tindakan" value={kode ?? ""} onValueChange={(v) => pilihTemplate(String(v))} className="gap-3">
                {kelompok.map((g, i) => (
                  <div key={g.kelompok} role="group" aria-labelledby={`${id}-k${i}`}>
                    <h3
                      id={`${id}-k${i}`}
                      className="sticky top-0 z-1 bg-popover py-1 text-[11px] font-semibold tracking-wide text-fg-subtle uppercase"
                    >
                      {g.kelompok} <span className="font-normal tabular-nums">({g.template.length})</span>
                    </h3>
                    <ul className="space-y-1">
                      {g.template.map((t) => (
                        <li key={t.kode}>
                          <label
                            className={cn(
                              "flex cursor-pointer items-start gap-2.5 rounded-[var(--radius-md)] border border-transparent px-2.5 py-2 transition-colors hover:bg-surface-2",
                              "has-[[data-checked]]:border-brand/40 has-[[data-checked]]:bg-brand-soft/60 pointer-coarse:py-2.5",
                            )}
                          >
                            <RadioGroupItem value={t.kode} className="mt-0.5" />
                            <span className="min-w-0">
                              <span className="block text-sm leading-snug font-medium text-fg">{t.nama}</span>
                              {t.isi.tindakan && <span className="mt-0.5 block truncate text-xs text-fg-muted">{t.isi.tindakan}</span>}
                            </span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </RadioGroup>
            )}
          </div>
        </section>

        {/* ------------------------------------------------ pratinjau */}
        <section
          aria-labelledby={terpilih ? idJudul : undefined}
          aria-label={terpilih ? undefined : "Pratinjau template"}
          className={cn(
            "flex min-h-0 flex-col rounded-[var(--radius-lg)] md:border md:border-border md:bg-surface-2/40 md:p-3",
            !terpilih && "max-md:hidden",
          )}
        >
          {terpilih ? (
            <form id={idForm} onSubmit={terapkan} noValidate aria-labelledby={idJudul} className="flex min-h-0 flex-1 flex-col gap-3">
              <div>
                <Button type="button" variant="ghost" size="sm" onClick={() => setKode(null)} className="-ml-2 mb-1 md:hidden">
                  <ArrowLeft data-icon="inline-start" aria-hidden />
                  Daftar template
                </Button>
                <Badge variant="outline" className="text-fg-muted">
                  {terpilih.kelompok}
                </Badge>
                <h3 id={idJudul} className="mt-1 text-base leading-snug font-semibold text-fg">
                  {terpilih.nama}
                </h3>
                <p className="mt-1 text-xs text-fg-muted [text-wrap:pretty]">
                  Centang baris yang ingin diisi. Baris yang sudah Anda isi tidak dicentang agar tidak tertimpa.
                </p>
              </div>

              <fieldset className="m-0 min-h-0 flex-1 overflow-y-auto overscroll-contain border-0 p-0">
                <legend className="sr-only">Baris informasi yang diterapkan</legend>
                <ul className="divide-y divide-border overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface">
                  {rencana.map((b) => (
                    <BarisPratinjau
                      key={b.id}
                      idBaris={`${id}-${b.id}`}
                      baris={b}
                      dipilih={b.status === "sama" || pilih.has(b.id)}
                      onPilih={(c) => ubahPilih(b.id, c)}
                    />
                  ))}
                </ul>
              </fieldset>

              <div className="space-y-1.5 text-xs text-fg-muted">
                <p className="flex items-start gap-1.5">
                  <ListChecks className="mt-px size-3.5 shrink-0 text-brand" aria-hidden />
                  Tanda (V) pada baris yang berubah dilepas: centang lagi setelah informasinya dijelaskan.
                </p>
                {!muatLembar && (
                  <p className="flex items-start gap-1.5 text-fg">
                    <AlertTriangle className="mt-px size-3.5 shrink-0 text-warning" aria-hidden />
                    Isi informasi akan panjang dan cetakan bisa melebihi satu lembar. Ringkas baris yang perlu setelah diterapkan.
                  </p>
                )}
              </div>
            </form>
          ) : (
            <KosongInfo
              ikon={LayoutTemplate}
              judul="Pilih template"
              ket="Pilih tindakan di daftar untuk melihat baris yang akan diisi."
              className="m-auto"
            />
          )}
        </section>
      </div>

      <DialogFooter className="sticky -bottom-4 z-1 bg-[color-mix(in_oklab,var(--muted)_50%,var(--popover))]">
        <p role="status" className="mr-auto text-xs text-fg">
          {pesan}
        </p>
        <Button type="button" size="sm" variant="outline" onClick={onTutup}>
          Batal
        </Button>
        {terpilih && (
          <Button type="submit" size="sm" form={idForm}>
            <CircleCheck data-icon="inline-start" aria-hidden />
            {jumlah > 0 ? `Terapkan ${jumlah} baris` : "Terapkan"}
          </Button>
        )}
      </DialogFooter>
    </>
  );
}

/* ------------------------------------------------------------ bagian */

const STATUS: Record<StatusBarisTemplate, { label: string; ikon: LucideIcon; warna: string; latar: string }> = {
  kosong: { label: "Baris kosong", ikon: CirclePlus, warna: "text-brand", latar: "bg-brand-soft" },
  beda: { label: "Menimpa isi sekarang", ikon: FilePenLine, warna: "text-warning", latar: "bg-warning-soft" },
  sama: { label: "Sudah sama", ikon: CircleCheck, warna: "text-success", latar: "bg-success-soft" },
};

function BarisPratinjau({
  idBaris,
  baris,
  dipilih,
  onPilih,
}: {
  idBaris: string;
  baris: BarisRencana;
  dipilih: boolean;
  onPilih: (centang: boolean) => void;
}) {
  const s = STATUS[baris.status];
  const sama = baris.status === "sama";
  return (
    <li className={cn("px-3 py-2.5", dipilih && !sama && "bg-brand-soft/30")}>
      <label className={cn("flex items-start gap-2.5", sama ? "cursor-default" : "cursor-pointer")}>
        <Checkbox
          checked={dipilih}
          disabled={sama}
          onCheckedChange={(c) => onPilih(c === true)}
          aria-describedby={`${idBaris}-isi${baris.status === "beda" ? ` ${idBaris}-lama` : ""}`}
          className="mt-0.5"
        />
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-sm font-medium text-fg">
            {baris.no && <span className="mr-1 tabular-nums text-fg-muted">{baris.no}</span>}
            {baris.label}
          </span>
          <Badge variant="outline" className={cn("border-transparent text-fg", s.latar)}>
            <s.ikon className={s.warna} aria-hidden />
            {s.label}
          </Badge>
        </span>
      </label>
      <p id={`${idBaris}-isi`} className="mt-1 pl-6.5 text-sm whitespace-pre-wrap text-fg [text-wrap:pretty]">
        {baris.isiBaru}
      </p>
      {baris.status === "beda" && (
        <p id={`${idBaris}-lama`} className="mt-1 pl-6.5 text-xs whitespace-pre-wrap text-fg-muted">
          <span className="font-medium">Isi sekarang:</span> {baris.isiLama}
        </p>
      )}
    </li>
  );
}

function MemuatDaftar() {
  return (
    <div aria-busy="true" aria-label="Memuat template" className="space-y-3 py-1">
      {[0, 1].map((g) => (
        <div key={g} className="space-y-2">
          <Skeleton className="h-3 w-24" />
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-11 w-full" />
          ))}
        </div>
      ))}
    </div>
  );
}

function GagalMuat({ onUlang }: { onUlang: () => void }) {
  return (
    <Empty className="border-0 p-4">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <AlertTriangle className="text-warning" aria-hidden />
        </EmptyMedia>
        <EmptyTitle>Template tidak dapat dimuat</EmptyTitle>
        <EmptyDescription>Periksa koneksi lalu coba lagi. Isi informasi tetap bisa diketik manual.</EmptyDescription>
      </EmptyHeader>
      <Button type="button" size="sm" variant="outline" onClick={onUlang}>
        <RotateCw data-icon="inline-start" aria-hidden />
        Coba lagi
      </Button>
    </Empty>
  );
}

function KosongInfo({ ikon: Ikon, judul, ket, className }: { ikon: LucideIcon; judul: string; ket: string; className?: string }) {
  return (
    <Empty className={cn("border-0 p-4", className)}>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Ikon aria-hidden />
        </EmptyMedia>
        <EmptyTitle>{judul}</EmptyTitle>
        <EmptyDescription>{ket}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
