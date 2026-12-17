"use client";

import { useId, useMemo, useState } from "react";
import { AlertCircle, FileSpreadsheet, FileText, Loader2, RefreshCw, Route, TriangleAlert } from "lucide-react";
import { VBarChart } from "@/components/charts/VBarChart";
import { ErrorState } from "@/components/feedback/States";
import { Button } from "@/components/shadcn/button";
import { Card } from "@/components/shadcn/card";
import { Checkbox } from "@/components/shadcn/checkbox";
import { Skeleton } from "@/components/shadcn/skeleton";
import { PilihanSegmen } from "@/features/form-rm/daftar-pasien/PilihanSegmen";
import { apiGet } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { downloadFromEndpoint } from "@/lib/download";
import { formatJam, formatNumber, tanggalHariIniWita } from "@/lib/format";
import { useAsyncData } from "@/lib/useAsyncData";
import { MONTHS_ID } from "@/server/modules/rl41/rl41.constants";
import { belumDipetakan } from "@/server/modules/rl311/rl311.hitung";
import type { Rl311Result } from "@/server/modules/rl311/rl311.types";
import { PemetaanRl311Sheet } from "./PemetaanRl311Sheet";
import { PemilihPeriodeRl311 } from "./PemilihPeriodeRl311";
import { pilihanAwalRl311, rentangRl311, type PilihanRl311 } from "./periode";
import { TabelFormulir, TabelSumber } from "./TabelRl311";

type Tampilan = "formulir" | "sumber";

export function Rl311View({ bolehLihatPeta, bolehUbahPeta }: { bolehLihatPeta: boolean; bolehUbahPeta: boolean }) {
  const id = useId();
  const hariIni = useMemo(() => tanggalHariIniWita(), []);
  const [pilihan, setPilihan] = useState<PilihanRl311>(() => pilihanAwalRl311(hariIni));
  const [tampilan, setTampilan] = useState<Tampilan>("formulir");
  const [semuaBaris, setSemuaBaris] = useState(false);
  const [petaBuka, setPetaBuka] = useState(false);
  const [sesiPeta, setSesiPeta] = useState(0);
  const bukaPeta = () => {
    setSesiPeta((n) => n + 1);
    setPetaBuka(true);
  };
  const [mengunduh, setMengunduh] = useState<"" | "xlsx" | "pdf">("");
  const [galatUnduh, setGalatUnduh] = useState<string | null>(null);

  const { from, to } = rentangRl311(pilihan);
  const { result, loading, error, reload } = useAsyncData<Rl311Result>(
    () => apiGet<Rl311Result>(`/api/laporan/rl311?${new URLSearchParams({ from, to })}`),
    [from, to],
  );
  const belum = result ? belumDipetakan(result) : [];
  const siap = !loading && !error && !!result;

  async function unduh(format: "xlsx" | "pdf") {
    setMengunduh(format);
    setGalatUnduh(null);
    try {
      const p = new URLSearchParams({ from, to, format });
      if (format === "xlsx") p.set("baris", semuaBaris ? "semua" : "terisi");
      await downloadFromEndpoint(`/api/laporan/rl311/export?${p}`, `RL-3.11.${format}`);
    } catch (e) {
      setGalatUnduh(e instanceof Error ? e.message : "Gagal mengunduh laporan.");
    } finally {
      setMengunduh("");
    }
  }
  const tombolUnduh = (format: "xlsx" | "pdf", label: string, Ikon: typeof FileText) => (
    <Button
      size="sm"
      variant={format === "xlsx" ? "default" : "outline"}
      className="pointer-coarse:h-11"
      disabled={!siap || mengunduh !== ""}
      onClick={() => unduh(format)}
    >
      {mengunduh === format ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Ikon aria-hidden />}
      {label}
    </Button>
  );

  return (
    <div className="space-y-4">
      <Card className="gap-3 p-4 shadow-xs">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <PemilihPeriodeRl311 nilai={pilihan} onChange={setPilihan} hariIni={hariIni} />
          <div className="flex flex-wrap items-center gap-2">
            {bolehLihatPeta && (
              <Button size="sm" variant="outline" className="pointer-coarse:h-11" onClick={bukaPeta}>
                <Route aria-hidden />
                Pemetaan
              </Button>
            )}
            {tombolUnduh("pdf", "PDF", FileText)}
            {tombolUnduh("xlsx", "Excel", FileSpreadsheet)}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-3">
          <PilihanSegmen<Tampilan>
            label="Tampilan laporan"
            itemClassName="pointer-coarse:h-11"
            value={tampilan}
            onChange={setTampilan}
            items={[
              { value: "formulir", label: "Formulir RL 3.11" },
              { value: "sumber", label: "Asal angka" },
            ]}
          />
          <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground pointer-coarse:min-h-11">
            <Checkbox checked={semuaBaris} onCheckedChange={setSemuaBaris} />
            Sertakan baris bernilai 0 di Excel
          </label>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground sm:ml-auto" aria-live="polite">
            {siap ? `${result.judulPeriode}, diperbarui pukul ${formatJam(result.updatedAt)}` : loading ? "Memuat…" : ""}
            <Button variant="ghost" size="icon-sm" aria-label="Muat ulang" title="Muat ulang" className="pointer-coarse:size-11" onClick={() => reload()}>
              <RefreshCw className={cn(loading && "animate-spin motion-reduce:animate-none")} aria-hidden />
            </Button>
          </p>
        </div>
      </Card>

      {galatUnduh && (
        <p role="alert" className="flex items-center gap-2 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger-ink">
          <AlertCircle className="size-4 shrink-0" aria-hidden />
          {galatUnduh}
        </p>
      )}

      {belum.length > 0 && (
        <div data-uji="belum-dipetakan" className="flex flex-col gap-3 rounded-lg bg-warning-soft px-4 py-3 text-sm sm:flex-row sm:items-start">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning-ink" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-warning-ink">Ada tindakan gigi yang belum dipetakan</p>
            <p className="mt-0.5 text-muted-foreground">
              {belum.map((t) => `${t.nama} (${formatNumber(t.n)})`).join(", ")} belum masuk laporan.
              {!bolehLihatPeta && " Minta petugas yang memegang izin Pemetaan Laporan RL untuk mengaturnya."}
            </p>
          </div>
          {bolehLihatPeta && (
            <Button variant="outline" size="sm" className="bg-background pointer-coarse:h-11" onClick={bukaPeta}>
              Atur pemetaan
            </Button>
          )}
        </div>
      )}

      <Card className="gap-0 overflow-hidden p-0 shadow-xs" aria-busy={loading}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b px-4 py-3">
          <h2 id={`${id}-judul`} className="font-semibold">
            {tampilan === "formulir" ? "Rekapitulasi Kegiatan Pelayanan Gigi dan Mulut" : "Asal angka per tindakan dan diagnosa"}
          </h2>
          {siap && (
            <p data-uji="ringkasan" className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground tabular-nums">{formatNumber(result.total)}</span> kegiatan dari{" "}
              <span className="font-semibold text-foreground tabular-nums">{formatNumber(result.kunjungan)}</span> kunjungan{" "}
              {result.ruang.map((r) => r.nama).join(", ")}
            </p>
          )}
        </div>
        {loading ? (
          <div className="divide-y">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="flex items-center gap-4 px-4 py-3">
                <Skeleton className="h-4 w-6" />
                <Skeleton className="h-4 w-48" />
                <Skeleton className="ml-auto h-4 w-10" />
              </div>
            ))}
          </div>
        ) : error || !result ? (
          <ErrorState onRetry={reload} />
        ) : (
          <>
            {result.total === 0 && (
              <p className="border-b bg-muted/50 px-4 py-2 text-sm text-muted-foreground">
                Tidak ada kegiatan poliklinik gigi pada {result.judulPeriode.toLowerCase().startsWith("tahun") ? result.judulPeriode.toLowerCase() : result.judulPeriode}. Formulir
                tetap bisa diunduh berisi nol.
              </p>
            )}
            {tampilan === "formulir" ? <TabelFormulir result={result} idJudul={`${id}-judul`} /> : <TabelSumber result={result} idJudul={`${id}-judul`} />}
          </>
        )}
      </Card>

      {siap && result.bulan.length > 1 && (
        <Card className="gap-2 p-4 shadow-xs">
          <h2 className="font-semibold">Kegiatan per bulan</h2>
          <VBarChart
            ariaLabel={`Kegiatan poliklinik gigi per bulan, ${result.judulPeriode}: ${result.bulan
              .map((m, i) => `${MONTHS_ID[Number(m.slice(5, 7)) - 1]} ${result.totalPerBulan[i]}`)
              .join(", ")}`}
            data={result.bulan.map((m, i) => ({
              label: MONTHS_ID[Number(m.slice(5, 7)) - 1].slice(0, 3),
              value: result.totalPerBulan[i],
              hint: `${MONTHS_ID[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`,
            }))}
          />
        </Card>
      )}

      <p className="max-w-[80ch] text-xs leading-relaxed text-muted-foreground">
        Sumber: SIMGOS (hanya dibaca), kunjungan Poliklinik Gigi dan Mulut. Satu tindakan yang dicatat dihitung satu kegiatan. Pengobatan
        Periodontal, Pengobatan Abses, dan Penyakit Mulut tidak punya tindakan sendiri di SIMGOS, jadi dihitung satu per kunjungan dari
        diagnosanya; abses yang ditangani dengan tindakan bedah mulut tidak dihitung lagi sebagai pengobatan abses (Juknis SIRS 6.3).
        {result?.periode.berjalan && " Periode ini belum berakhir, jadi angkanya masih bertambah."}
      </p>

      {bolehLihatPeta && sesiPeta > 0 && <PemetaanRl311Sheet key={sesiPeta} open={petaBuka} onClose={() => setPetaBuka(false)} bolehUbah={bolehUbahPeta} onTersimpan={reload} />}
    </div>
  );
}
