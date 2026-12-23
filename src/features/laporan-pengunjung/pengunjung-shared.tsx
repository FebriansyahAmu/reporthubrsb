"use client";

import { motion } from "framer-motion";
import { RotateCcw } from "lucide-react";
import { Card as KartuAngka } from "@/components/shadcn/card";
import { Card } from "@/components/ui/Card";
import { DatePicker } from "@/components/ui/DatePicker";
import { Label } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import type {
  CaraBayar,
  JenisLayanan,
  TindakLanjut,
} from "@/server/modules/pengunjung/pengunjung.types";

/* ------------------------------------------------------------------ periode */

const p2 = (n: number) => String(n).padStart(2, "0");
export const ymd = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;

export type PresetKey = "bulan-ini" | "30-hari" | "bulan-lalu" | "tahun-ini";

export function presetRange(key: PresetKey): { from: string; to: string } {
  const now = new Date();
  const today = ymd(now);
  if (key === "30-hari") {
    const f = new Date(now);
    f.setDate(f.getDate() - 29);
    return { from: ymd(f), to: today };
  }
  if (key === "bulan-lalu") {
    const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const last = new Date(now.getFullYear(), now.getMonth(), 0);
    return { from: ymd(first), to: ymd(last) };
  }
  if (key === "tahun-ini") return { from: ymd(new Date(now.getFullYear(), 0, 1)), to: today };
  return { from: ymd(new Date(now.getFullYear(), now.getMonth(), 1)), to: today };
}

export const PRESETS: { key: PresetKey; label: string }[] = [
  { key: "bulan-ini", label: "Bulan ini" },
  { key: "30-hari", label: "30 hari" },
  { key: "bulan-lalu", label: "Bulan lalu" },
  { key: "tahun-ini", label: "Tahun ini" },
];

export const JENIS: { key: JenisLayanan; label: string }[] = [
  { key: 1, label: "Rawat Jalan" },
  { key: 2, label: "Gawat Darurat" },
  { key: 3, label: "Rawat Inap" },
];
export const CARA_BAYAR: { key: CaraBayar; label: string }[] = [
  { key: 0, label: "Semua" },
  { key: 2, label: "BPJS" },
  { key: 1, label: "Umum" },
];
export const TINDAK: { key: TindakLanjut; label: string }[] = [
  { key: "all", label: "Semua" },
  { key: "rajal", label: "Rawat Jalan" },
  { key: "ranap", label: "Lanjut Ranap" },
];
export const jenisLabel = (j: JenisLayanan) => JENIS.find((x) => x.key === j)?.label ?? "—";

/** Warna entitas chart per jenis layanan (konsisten dengan dashboard, CVD-safe). */
export const warnaJenis = (j: JenisLayanan): string =>
  j === 1 ? "var(--chart-rj)" : j === 2 ? "var(--chart-igd)" : "var(--chart-ri)";

/* ------------------------------------------------------------------- filter */

export type FilterValues = {
  from: string;
  to: string;
  jenis: JenisLayanan;
  ruangan: string;
  caraBayar: CaraBayar;
  tindak: TindakLanjut;
};

/**
 * Kartu filter bersama kedua tab (Daftar & Analisis DPJP). Nilai & handler
 * dikelola induk agar saringan tetap saat berpindah tab.
 */
export function FilterBar({
  from,
  to,
  preset,
  jenis,
  ruangan,
  caraBayar,
  tindak,
  roomOptions,
  rangeInvalid,
  hasFilter,
  onPreset,
  onFrom,
  onTo,
  onJenis,
  onRuangan,
  onCaraBayar,
  onTindak,
  onReset,
}: FilterValues & {
  preset: PresetKey | "";
  roomOptions: { value: string; label: string }[];
  rangeInvalid: boolean;
  hasFilter: boolean;
  onPreset: (k: PresetKey) => void;
  onFrom: (v: string) => void;
  onTo: (v: string) => void;
  onJenis: (j: JenisLayanan) => void;
  onRuangan: (v: string) => void;
  onCaraBayar: (c: CaraBayar) => void;
  onTindak: (t: TindakLanjut) => void;
  onReset: () => void;
}) {
  const isIgd = jenis === 2;
  return (
    <Card className="p-4">
      <div>
        <Label>Periode</Label>
        <div className="flex flex-wrap items-center gap-2">
          {PRESETS.map((pr) => (
            <Chip key={pr.key} active={preset === pr.key} onClick={() => onPreset(pr.key)}>
              {pr.label}
            </Chip>
          ))}
          <span className="mx-1 hidden h-5 w-px bg-border sm:block" />
          <div className="w-[10.5rem]">
            <DatePicker value={from} onChange={onFrom} max={to || undefined} clearable={false} />
          </div>
          <span className="text-fg-subtle">–</span>
          <div className="w-[10.5rem]">
            <DatePicker value={to} onChange={onTo} min={from || undefined} clearable={false} />
          </div>
        </div>
      </div>

      {rangeInvalid && (
        <p className="mt-2 text-xs text-danger">Tanggal awal melebihi tanggal akhir.</p>
      )}

      <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-3">
        <div>
          <Label>Jenis layanan</Label>
          <Segmented
            options={JENIS.map((jn) => ({ key: String(jn.key), label: jn.label }))}
            value={String(jenis)}
            onChange={(v) => onJenis(Number(v) as JenisLayanan)}
          />
        </div>
        <div className="min-w-[13rem]">
          <Label>Ruangan</Label>
          <Select
            value={ruangan}
            onChange={onRuangan}
            options={roomOptions}
            placeholder="Semua ruangan"
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-3">
        <div>
          <Label>Cara bayar</Label>
          <Segmented
            options={CARA_BAYAR.map((c) => ({ key: String(c.key), label: c.label }))}
            value={String(caraBayar)}
            onChange={(v) => onCaraBayar(Number(v) as CaraBayar)}
          />
        </div>
        {isIgd && (
          <div>
            <Label>Tindak lanjut IGD</Label>
            <Segmented
              options={TINDAK.map((t) => ({ key: t.key, label: t.label }))}
              value={tindak}
              onChange={(v) => onTindak(v as TindakLanjut)}
            />
          </div>
        )}
        {hasFilter && (
          <button
            type="button"
            onClick={onReset}
            className="mb-0.5 ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-medium text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
          >
            <RotateCcw className="size-3.5" />
            Reset
          </button>
        )}
      </div>
    </Card>
  );
}

/* --------------------------------------------------------------- stat tiles */

export function StatTile({
  icon: Icon,
  label,
  value,
  hint,
  loading,
  accent,
}: {
  icon: typeof RotateCcw;
  label: string;
  value: string;
  hint?: string;
  loading: boolean;
  accent?: boolean;
}) {
  return (
    <KartuAngka className="gap-0 p-4 shadow-xs">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-fg-muted">{label}</p>
        <span
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-[var(--radius-md)]",
            accent ? "bg-brand-soft text-brand" : "bg-surface-2 text-fg-muted",
          )}
        >
          <Icon className="size-3.5" />
        </span>
      </div>
      <p className="mt-2 text-2xl font-semibold tabular text-fg">
        {loading ? <span className="text-fg-subtle">—</span> : value}
      </p>
      {hint && !loading && <p className="mt-0.5 truncate text-[11px] text-fg-subtle">{hint}</p>}
    </KartuAngka>
  );
}

export function SplitTile({
  icon: Icon,
  label,
  aLabel,
  bLabel,
  a,
  b,
  loading,
}: {
  icon?: typeof RotateCcw;
  label: string;
  aLabel: string;
  bLabel: string;
  a: number;
  b: number;
  loading: boolean;
}) {
  const total = a + b;
  const aPct = total > 0 ? (a / total) * 100 : 50;
  return (
    <KartuAngka className="gap-0 p-4 shadow-xs">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-fg-muted">{label}</p>
        {Icon && (
          <span className="flex size-7 items-center justify-center rounded-[var(--radius-md)] bg-surface-2 text-fg-muted">
            <Icon className="size-3.5" />
          </span>
        )}
      </div>
      {loading ? (
        <div className="mt-3 space-y-2">
          <Skeleton className="h-2 w-full rounded-full" />
          <Skeleton className="h-3 w-24 rounded" />
        </div>
      ) : (
        <>
          <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-surface-2">
            <span className="h-full bg-teal" style={{ width: `${aPct}%` }} />
            <span className="h-full bg-brand" style={{ width: `${100 - aPct}%` }} />
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-fg-muted tabular">
            <span className="inline-flex items-center gap-1">
              <span className="size-1.5 rounded-full bg-teal" />
              {aLabel} {formatNumber(a)}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="size-1.5 rounded-full bg-brand" />
              {bLabel} {formatNumber(b)}
            </span>
          </div>
        </>
      )}
    </KartuAngka>
  );
}

/* ------------------------------------------------------------------ controls */

export function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors",
        active
          ? "border-brand bg-brand-soft text-brand-soft-fg"
          : "border-border bg-surface text-fg-muted hover:bg-surface-2 hover:text-fg",
      )}
    >
      {children}
    </button>
  );
}

export function Segmented({
  options,
  value,
  onChange,
}: {
  options: { key: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="inline-flex items-center gap-0.5 rounded-[var(--radius-md)] border border-border bg-surface-2/60 p-0.5">
      {options.map((o) => {
        const active = o.key === value;
        return (
          <button
            key={o.key}
            type="button"
            onClick={() => onChange(o.key)}
            className={cn(
              "relative rounded-[calc(var(--radius-md)-2px)] px-3 py-1.5 text-[13px] font-medium transition-colors",
              active ? "text-fg" : "text-fg-muted hover:text-fg",
            )}
          >
            {active && (
              <motion.span
                layoutId={`pengunjung-seg-${options.map((x) => x.key).join()}`}
                className="absolute inset-0 rounded-[calc(var(--radius-md)-2px)] bg-surface shadow-xs ring-1 ring-border"
                transition={{ type: "spring", stiffness: 400, damping: 32 }}
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
