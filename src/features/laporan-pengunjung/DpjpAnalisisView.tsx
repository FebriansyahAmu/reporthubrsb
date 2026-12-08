"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronsUpDown, Clock, RefreshCw, Repeat, Stethoscope, Users } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorState } from "@/components/feedback/States";
import { Skeleton } from "@/components/ui/Skeleton";
import { HBarList } from "@/components/charts/HBarList";
import { cn } from "@/lib/cn";
import { useAsyncData } from "@/lib/useAsyncData";
import { formatDate, formatJam, formatNumber } from "@/lib/format";
import type { DpjpItem, DpjpResult } from "@/server/modules/pengunjung/pengunjung.types";
import { jenisLabel, StatTile, warnaJenis, type FilterValues } from "./pengunjung-shared";

const TOP_N = 15;

async function fetchDpjp(f: FilterValues): Promise<DpjpResult> {
  const p = new URLSearchParams({
    from: f.from,
    to: f.to,
    jenis: String(f.jenis),
    ruangan: f.ruangan,
    caraBayar: String(f.caraBayar),
    tindak: f.tindak,
  });
  const res = await fetch(`/api/laporan/pengunjung/dpjp?${p.toString()}`);
  if (!res.ok) throw new Error("Gagal memuat analisis DPJP");
  return ((await res.json()) as { data: DpjpResult }).data;
}

/** desimal gaya Indonesia (koma), mis. 1.75 → "1,75". */
const dec = (n: number) => n.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type SortKey = "dokter" | "kunjungan" | "pasien" | "baru" | "hariPraktik" | "perPasien" | "perHari";

const KOLOM: { key: SortKey; label: string; ket?: string; num: boolean }[] = [
  { key: "dokter", label: "DPJP", num: false },
  { key: "kunjungan", label: "Kunjungan", num: true },
  { key: "pasien", label: "Pasien", num: true },
  { key: "baru", label: "Baru", num: true },
  { key: "hariPraktik", label: "Hari praktik", num: true },
  { key: "perPasien", label: "Rata²/pasien", ket: "kunjungan per pasien", num: true },
  { key: "perHari", label: "Rata²/hari", ket: "kunjungan per hari praktik", num: true },
];

/** Tab "Analisis per DPJP": rata-rata kunjungan per pasien & per hari praktik. */
export function DpjpAnalisisView({ filter }: { filter: FilterValues }) {
  const { from, to, jenis, ruangan, caraBayar, tindak } = filter;
  const { result, loading, error, reload } = useAsyncData<DpjpResult>(
    () => fetchDpjp(filter),
    [from, to, jenis, ruangan, caraBayar, tindak],
  );

  const [sortKey, setSortKey] = useState<SortKey>("kunjungan");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const rows = useMemo(() => result?.data ?? [], [result]);
  const summary = result?.summary ?? null;
  const updatedAt = result?.updatedAt ?? null;
  const warna = warnaJenis(jenis);

  const sorted = useMemo(() => {
    const arr = [...rows];
    const factor = sortDir === "asc" ? 1 : -1;
    arr.sort((a, b) => {
      if (sortKey === "dokter") return factor * a.dokter.localeCompare(b.dokter, "id");
      return factor * ((a[sortKey] as number) - (b[sortKey] as number));
    });
    return arr;
  }, [rows, sortKey, sortDir]);

  const barItems = useMemo(
    () =>
      [...rows]
        .sort((a, b) => b.kunjungan - a.kunjungan)
        .slice(0, TOP_N)
        .map((d) => ({
          label: d.dokter,
          value: d.kunjungan,
          color: warna,
          sub: `${formatNumber(d.pasien)} pasien`,
        })),
    [rows, warna],
  );

  function onSort(key: SortKey) {
    if (key === sortKey) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir(key === "dokter" ? "asc" : "desc"); // teks default A→Z, angka default besar→kecil
    }
  }

  return (
    <div className="space-y-5">
      {/* Status bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-fg-muted">
          <Clock className="size-4" />
          {updatedAt ? (
            <span className="tabular">Diperbarui pukul {formatJam(updatedAt)}</span>
          ) : (
            <span>Memuat…</span>
          )}
        </div>
        <Button
          variant="secondary"
          size="sm"
          icon={<RefreshCw className={cn("size-4", loading && "animate-spin")} />}
          onClick={() => reload()}
        >
          Refresh
        </Button>
      </div>

      {/* KPI global */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          icon={Stethoscope}
          label="Jumlah DPJP"
          value={summary ? formatNumber(summary.totalDpjp) : "—"}
          hint={summary ? `${formatNumber(summary.totalKunjungan)} kunjungan · ${formatNumber(summary.totalPasien)} pasien` : ""}
          loading={loading}
          accent
        />
        <StatTile
          icon={Users}
          label="Rata² kunjungan / DPJP"
          value={summary ? dec(summary.rataKunjunganPerDpjp) : "—"}
          hint={summary ? `selama ${formatNumber(summary.hariAktif)} hari aktif` : ""}
          loading={loading}
        />
        <StatTile
          icon={Repeat}
          label="Rata² kunjungan / pasien"
          value={summary ? dec(summary.rataPerPasien) : "—"}
          hint="rata-rata berapa kali satu pasien berkunjung"
          loading={loading}
        />
        <StatTile
          icon={Stethoscope}
          label="DPJP tersibuk"
          value={summary?.terbanyak ? formatNumber(summary.terbanyak.kunjungan) : "—"}
          hint={summary?.terbanyak ? summary.terbanyak.dokter : ""}
          loading={loading}
        />
      </div>

      {error ? (
        <ErrorState onRetry={reload} />
      ) : loading ? (
        <PanelSkeleton />
      ) : rows.length === 0 ? (
        <EmptyState
          title="Tidak ada data DPJP"
          description="Tidak ada kunjungan untuk periode & filter ini. Coba perlebar periode atau ubah jenis layanan/ruangan."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
          {/* Peringkat */}
          <Card className="p-4 lg:col-span-2">
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-fg">Peringkat DPJP · {jenisLabel(jenis)}</h3>
              <span className="text-[11px] text-fg-subtle">kunjungan terbanyak</span>
            </div>
            <HBarList items={barItems} />
            {rows.length > TOP_N && (
              <p className="mt-3 text-[11px] text-fg-subtle">
                Menampilkan {TOP_N} teratas dari {formatNumber(rows.length)} DPJP. Selengkapnya di tabel.
              </p>
            )}
          </Card>

          {/* Tabel sortabel */}
          <Card className="overflow-hidden p-0 lg:col-span-3">
            <div className="border-b border-border px-4 py-3">
              <h3 className="text-sm font-semibold text-fg">Rincian per DPJP</h3>
              <p className="text-[11px] text-fg-subtle">
                {formatDate(from)} – {formatDate(to)} · klik judul kolom untuk mengurutkan
              </p>
            </div>
            <div
              role="region"
              aria-label="Tabel rincian per DPJP"
              tabIndex={0}
              className="w-full overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-ring"
            >
              <table className="w-full min-w-[40rem] border-collapse text-sm">
                <caption className="sr-only">
                  Rincian kunjungan per DPJP: jumlah kunjungan, pasien unik, pasien baru, hari praktik, rata-rata
                  kunjungan per pasien, dan rata-rata kunjungan per hari praktik.
                </caption>
                <thead className="bg-surface-2/60">
                  <tr className="border-b border-border">
                    {KOLOM.map((k) => (
                      <SortTh
                        key={k.key}
                        col={k}
                        active={sortKey === k.key}
                        dir={sortDir}
                        onSort={() => onSort(k.key)}
                      />
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((d) => (
                    <DpjpRow key={d.nip ?? "—"} d={d} warna={warna} />
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

function SortTh({
  col,
  active,
  dir,
  onSort,
}: {
  col: (typeof KOLOM)[number];
  active: boolean;
  dir: "asc" | "desc";
  onSort: () => void;
}) {
  return (
    <th
      scope="col"
      aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : undefined}
      className={cn(
        "p-0 text-xs font-semibold uppercase tracking-wide text-fg-muted",
        col.num ? "text-right" : "text-left",
      )}
    >
      <button
        type="button"
        onClick={onSort}
        // aria-description (ARIA 1.3): jelaskan tombol bisa mengurutkan tanpa menimpa nama kolom. Di-spread agar lolos aturan jsx-a11y yang masih konservatif.
        {...({ "aria-description": "Dapat diurutkan" } as Record<string, string>)}
        title={col.ket}
        className={cn(
          "flex w-full items-center gap-1 px-3 py-3 transition-colors hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-ring",
          col.num ? "justify-end" : "justify-start",
          active && "text-brand",
        )}
      >
        <span>{col.label}</span>
        {active ? (
          dir === "asc" ? (
            <ArrowUp className="size-3.5 shrink-0" aria-hidden />
          ) : (
            <ArrowDown className="size-3.5 shrink-0" aria-hidden />
          )
        ) : (
          <ChevronsUpDown className="size-3.5 shrink-0 text-fg-subtle/60" aria-hidden />
        )}
      </button>
    </th>
  );
}

function DpjpRow({ d, warna }: { d: DpjpItem; warna: string }) {
  const tanpa = d.nip == null;
  return (
    <tr className="border-b border-border last:border-0 transition-colors hover:bg-surface-2/50">
      <td className="px-3 py-2.5 align-middle">
        <span className={cn("font-medium", tanpa ? "italic text-fg-subtle" : "text-fg")}>{d.dokter}</span>
      </td>
      <td className="px-3 py-2.5 text-right align-middle">
        <span className="font-semibold tabular text-fg">{formatNumber(d.kunjungan)}</span>
        <span className="ml-1 text-[11px] text-fg-subtle tabular">{dec(d.pctKunjungan).replace(",00", "")}%</span>
        <span className="mt-1 block h-1 overflow-hidden rounded-full" style={{ background: "var(--chart-track)" }}>
          <span className="block h-full rounded-full" style={{ width: `${d.pctKunjungan}%`, background: warna }} />
        </span>
      </td>
      <td className="px-3 py-2.5 text-right align-middle tabular text-fg-muted">{formatNumber(d.pasien)}</td>
      <td className="px-3 py-2.5 text-right align-middle tabular text-fg-muted">{formatNumber(d.baru)}</td>
      <td className="px-3 py-2.5 text-right align-middle tabular text-fg-muted">{formatNumber(d.hariPraktik)}</td>
      <td className="px-3 py-2.5 text-right align-middle">
        <span className="font-semibold tabular text-fg">{dec(d.perPasien)}</span>
      </td>
      <td className="px-3 py-2.5 text-right align-middle">
        <span className="font-semibold tabular text-fg">{dec(d.perHari)}</span>
      </td>
    </tr>
  );
}

function PanelSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
      <Card className="space-y-3 p-4 lg:col-span-2">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="space-y-1.5">
            <Skeleton className="h-3 w-40 rounded" />
            <Skeleton className="h-2 w-full rounded-full" />
          </div>
        ))}
      </Card>
      <Card className="p-4 lg:col-span-3">
        <div className="space-y-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-7 w-full rounded" />
          ))}
        </div>
      </Card>
    </div>
  );
}
