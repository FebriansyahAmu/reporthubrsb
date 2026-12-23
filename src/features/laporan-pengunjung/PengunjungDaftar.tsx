"use client";

import { useState } from "react";
import { AlertCircle, ArrowRightLeft, CalendarDays, Clock, FileSpreadsheet, RefreshCw, UserPlus, Users } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Table, THead, TH, TBody, TR, TD } from "@/components/ui/Table";
import { Pagination } from "@/components/ui/Pagination";
import { EmptyState, ErrorState } from "@/components/feedback/States";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/cn";
import { useAsyncData } from "@/lib/useAsyncData";
import { downloadFromEndpoint } from "@/lib/download";
import { formatDate, formatJam, formatNumber } from "@/lib/format";
import type { PageMeta } from "@/lib/types";
import type { PengunjungResult } from "@/server/modules/pengunjung/pengunjung.types";
import { jenisLabel, StatTile, SplitTile, type FilterValues } from "./pengunjung-shared";

const PAGE_SIZE = 25;

async function fetchPengunjung(f: FilterValues, page: number): Promise<PengunjungResult> {
  const p = new URLSearchParams({
    from: f.from,
    to: f.to,
    jenis: String(f.jenis),
    ruangan: f.ruangan,
    caraBayar: String(f.caraBayar),
    tindak: f.tindak,
    page: String(page),
    pageSize: String(PAGE_SIZE),
  });
  const res = await fetch(`/api/laporan/pengunjung?${p.toString()}`);
  if (!res.ok) throw new Error("Gagal memuat data");
  return ((await res.json()) as { data: PengunjungResult }).data;
}

/** Tab "Daftar Kunjungan": tabel pengunjung berpaginasi + ringkasan + export. */
export function PengunjungDaftar({ filter }: { filter: FilterValues }) {
  const { from, to, jenis, ruangan, caraBayar, tindak } = filter;
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  // Reset ke halaman 1 saat filter berubah.
  const filterKey = `${from}|${to}|${jenis}|${ruangan}|${caraBayar}|${tindak}`;
  const [prevKey, setPrevKey] = useState(filterKey);
  if (prevKey !== filterKey) {
    setPrevKey(filterKey);
    setPage(1);
  }

  const { result, loading, error, reload } = useAsyncData<PengunjungResult>(
    () => fetchPengunjung(filter, page),
    [from, to, jenis, ruangan, caraBayar, tindak, page],
  );

  const items = result?.data ?? [];
  const summary = result?.summary ?? null;
  const rata = summary?.rataHarian ?? null;
  const meta = result?.meta ?? null;
  const updatedAt = result?.updatedAt ?? null;
  const isIgd = jenis === 2;
  const total = summary?.total ?? 0;
  const canExport = from <= to && !loading && total > 0;

  async function doExport() {
    setExporting(true);
    setExportError(null);
    try {
      const p = new URLSearchParams({
        from,
        to,
        jenis: String(jenis),
        ruangan,
        caraBayar: String(caraBayar),
        tindak,
      });
      await downloadFromEndpoint(
        `/api/laporan/pengunjung/export?${p.toString()}`,
        "Laporan-Pengunjung.xlsx",
      );
    } catch (e) {
      setExportError(e instanceof Error ? e.message : "Gagal mengekspor data.");
    } finally {
      setExporting(false);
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
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw className={cn("size-4", loading && "animate-spin")} />}
            onClick={() => reload()}
          >
            Refresh
          </Button>
          <Button
            size="sm"
            icon={<FileSpreadsheet className="size-4" />}
            loading={exporting}
            disabled={!canExport}
            onClick={doExport}
            title={total > 0 ? "Unduh Excel sesuai filter" : "Tidak ada data untuk diekspor"}
          >
            Export Excel
          </Button>
        </div>
      </div>

      {exportError && (
        <div className="flex items-center gap-2 rounded-[var(--radius-md)] border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger">
          <AlertCircle className="size-4 shrink-0" />
          {exportError}
        </div>
      )}

      {/* Ringkasan */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatTile
          icon={Users}
          label="Total kunjungan"
          value={summary ? formatNumber(summary.total) : "—"}
          hint={summary ? `${formatNumber(summary.baru)} baru · ${formatNumber(summary.lama)} lama` : ""}
          loading={loading}
          accent
        />
        <StatTile
          icon={CalendarDays}
          label="Rata-rata kunjungan per hari"
          value={rata?.nilai != null ? formatNumber(rata.nilai) : "—"}
          hint={rata ? (rata.hari > 0 ? `dibagi ${formatNumber(rata.hari)} ${rata.dasar === "buka" ? "hari buka poliklinik" : "hari"}` : "belum ada hari yang dihitung") : ""}
          loading={loading}
        />
        <StatTile
          icon={UserPlus}
          label="Pasien baru"
          value={summary ? formatNumber(summary.baru) : "—"}
          hint={summary && summary.total > 0 ? `${Math.round((summary.baru / summary.total) * 100)}% dari total` : ""}
          loading={loading}
        />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <SplitTile
          label="Komposisi L / P"
          aLabel="L"
          bLabel="P"
          a={summary?.lk ?? 0}
          b={summary?.pr ?? 0}
          loading={loading}
        />
        {isIgd ? (
          <SplitTile
            icon={ArrowRightLeft}
            label="Tindak lanjut IGD"
            aLabel="Rawat Jalan"
            bLabel="Rawat Inap"
            a={summary?.igdRajal ?? 0}
            b={summary?.igdRanap ?? 0}
            loading={loading}
          />
        ) : (
          <StatTile
            icon={Clock}
            label="Pasien lama"
            value={summary ? formatNumber(summary.lama) : "—"}
            hint={summary && summary.total > 0 ? `${Math.round((summary.lama / summary.total) * 100)}% dari total` : ""}
            loading={loading}
          />
        )}
      </div>

      {/* Tabel */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-fg">Daftar kunjungan · {jenisLabel(jenis)}</h3>
          <p className="text-[11px] text-fg-subtle">
            {formatDate(from)} – {formatDate(to)}
          </p>
        </div>
        {meta && !loading && (
          <span className="text-xs text-fg-subtle tabular">{formatNumber(meta.total)} kunjungan</span>
        )}
      </div>

      <Card className="overflow-hidden p-0">
        {loading ? (
          <TableSkeleton igd={isIgd} />
        ) : error ? (
          <ErrorState onRetry={reload} />
        ) : items.length === 0 ? (
          <EmptyState
            title="Tidak ada kunjungan"
            description="Tidak ada data untuk periode & filter ini. Coba perlebar periode, ganti jenis layanan, atau ubah ruangan."
          />
        ) : (
          <>
            <Table>
              <THead>
                <TH className="w-10 text-center">No</TH>
                <TH>Pasien</TH>
                <TH className="text-center">JK</TH>
                <TH className="text-center">Umur</TH>
                <TH className="text-center">Status</TH>
                <TH className="hidden md:table-cell">NOPEN</TH>
                <TH className="hidden lg:table-cell">Tgl Registrasi</TH>
                <TH>Unit Pelayanan</TH>
                <TH className="hidden xl:table-cell">Cara Bayar</TH>
                <TH className="hidden xl:table-cell">Dokter</TH>
                {isIgd && <TH className="text-center">Tindak Lanjut</TH>}
              </THead>
              <TBody>
                {items.map((it, i) => (
                  <TR key={it.nopen}>
                    <TD className="text-center text-xs text-fg-subtle tabular">
                      {(meta ? (meta.page - 1) * meta.pageSize : 0) + i + 1}
                    </TD>
                    <TD>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-fg" title={it.nama}>
                          {it.nama}
                        </p>
                        <p className="font-mono text-[11px] text-fg-subtle">{it.norm}</p>
                      </div>
                    </TD>
                    <TD align="center">
                      <span className={cn("text-xs font-semibold", it.jk === "L" ? "text-teal" : "text-brand")}>
                        {it.jk}
                      </span>
                    </TD>
                    <TD align="center" className="tabular text-fg-muted">
                      {it.umur} th
                    </TD>
                    <TD align="center">
                      <Badge tone={it.baru ? "success" : "neutral"}>{it.baru ? "Baru" : "Lama"}</Badge>
                    </TD>
                    <TD className="hidden font-mono text-xs text-fg-muted md:table-cell">{it.nopen}</TD>
                    <TD className="hidden text-xs text-fg-muted lg:table-cell tabular">{it.tglReg}</TD>
                    <TD className="text-fg-muted">{it.unit}</TD>
                    <TD className="hidden text-fg-muted xl:table-cell">{it.caraBayar}</TD>
                    <TD className="hidden text-fg-muted xl:table-cell">{it.dokter}</TD>
                    {isIgd && (
                      <TD align="center">
                        <Badge tone={it.tindakLanjut === "ranap" ? "brand" : "accent"}>
                          {it.tindakLanjut === "ranap" ? "→ Rawat Inap" : "Rawat Jalan"}
                        </Badge>
                      </TD>
                    )}
                  </TR>
                ))}
              </TBody>
            </Table>
            {meta && meta.total > 0 && <Pagination meta={meta as PageMeta} onPageChange={setPage} />}
          </>
        )}
      </Card>
    </div>
  );
}

function TableSkeleton({ igd }: { igd: boolean }) {
  return (
    <div className="divide-y divide-border">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-3.5">
          <Skeleton className="size-5 rounded" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-44 rounded" />
            <Skeleton className="h-3 w-20 rounded" />
          </div>
          <Skeleton className="hidden h-5 w-14 rounded-full sm:block" />
          <Skeleton className="hidden h-4 w-28 rounded md:block" />
          {igd && <Skeleton className="hidden h-5 w-20 rounded-full lg:block" />}
        </div>
      ))}
    </div>
  );
}
