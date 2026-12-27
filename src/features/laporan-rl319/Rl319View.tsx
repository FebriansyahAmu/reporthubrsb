"use client";

import { useId, useMemo, useState } from "react";
import { AlertCircle, FileSpreadsheet, FileText, Info, Loader2, RefreshCw, Route, TriangleAlert } from "lucide-react";
import { ErrorState } from "@/components/feedback/States";
import { Button } from "@/components/shadcn/button";
import { Card } from "@/components/shadcn/card";
import { Skeleton } from "@/components/shadcn/skeleton";
import { PilihanSegmen } from "@/features/form-rm/daftar-pasien/PilihanSegmen";
import { PemilihPeriodeRl311 } from "@/features/laporan-rl311/PemilihPeriodeRl311";
import { pilihanAwalRl311, rentangRl311, type PilihanRl311 } from "@/features/laporan-rl311/periode";
import { apiGet } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { downloadFromEndpoint } from "@/lib/download";
import { formatJam, formatNumber, tanggalHariIniWita } from "@/lib/format";
import { useAsyncData } from "@/lib/useAsyncData";
import { catatanRl319, teksBelum } from "@/server/modules/rl319/rl319.dokumen";
import type { Rl319Result } from "@/server/modules/rl319/rl319.types";
import { PemetaanRl319Sheet } from "./PemetaanRl319Sheet";
import { TabelBulanan, TabelFormulir, TabelUnit } from "./TabelRl319";

type Tampilan = "formulir" | "unit" | "bulan";

const TAMPILAN: Record<Tampilan, { label: string; judul: string; Tabel: typeof TabelFormulir }> = {
  formulir: { label: "Formulir RL 3.19", judul: "Rekapitulasi cara bayar", Tabel: TabelFormulir },
  unit: { label: "Per unit", judul: "Asal angka per unit", Tabel: TabelUnit },
  bulan: { label: "Per bulan", judul: "Semua cara bayar per bulan", Tabel: TabelBulanan },
};

export function Rl319View({ bolehLihatPeta, bolehUbahPeta }: { bolehLihatPeta: boolean; bolehUbahPeta: boolean }) {
  const id = useId();
  const hariIni = useMemo(() => tanggalHariIniWita(), []);
  const [pilihan, setPilihan] = useState<PilihanRl311>(() => pilihanAwalRl311(hariIni));
  const [tampilan, setTampilan] = useState<Tampilan>("formulir");
  const [petaBuka, setPetaBuka] = useState(false);
  const [sesiPeta, setSesiPeta] = useState(0);
  const [mengunduh, setMengunduh] = useState<"" | "xlsx" | "pdf">("");
  const [galatUnduh, setGalatUnduh] = useState<string | null>(null);

  const { from, to } = rentangRl311(pilihan);
  const query = new URLSearchParams({ from, to }).toString();
  const { result, loading, error, reload } = useAsyncData<Rl319Result>(() => apiGet<Rl319Result>(`/api/laporan/rl319?${query}`), [query]);
  const siap = !loading && !error && !!result;
  const belum = result && !error ? teksBelum(result) : "";
  const { judul, Tabel } = TAMPILAN[tampilan];

  const bukaPeta = () => {
    setSesiPeta((n) => n + 1);
    setPetaBuka(true);
  };

  async function unduh(format: "xlsx" | "pdf") {
    setMengunduh(format);
    setGalatUnduh(null);
    try {
      await downloadFromEndpoint(`/api/laporan/rl319/export?${query}&format=${format}`, `RL-3.19.${format}`);
    } catch (e) {
      setGalatUnduh(e instanceof Error ? e.message : "Gagal mengunduh laporan.");
    } finally {
      setMengunduh("");
    }
  }
  const tombolUnduh = (format: "xlsx" | "pdf", label: string, Ikon: typeof FileText) => (
    <Button size="sm" variant={format === "xlsx" ? "default" : "outline"} className="pointer-coarse:h-11" disabled={!siap || mengunduh !== ""} onClick={() => unduh(format)}>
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
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t pt-3">
          <PilihanSegmen<Tampilan>
            label="Tampilan laporan"
            itemClassName="pointer-coarse:h-11"
            value={tampilan}
            onChange={setTampilan}
            items={(Object.keys(TAMPILAN) as Tampilan[]).map((t) => ({ value: t, label: TAMPILAN[t].label }))}
          />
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

      {belum && (
        <div data-uji="belum-dipetakan" className="flex flex-col gap-3 rounded-lg bg-warning-soft px-4 py-3 text-sm sm:flex-row sm:items-start">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning-ink" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-warning-ink">Ada pasien yang belum masuk laporan</p>
            <p className="mt-0.5 text-muted-foreground">
              {belum}. Tentukan barisnya supaya ikut dihitung.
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
            {judul}
          </h2>
          {result && !error && (
            <p data-uji="ringkasan" className="text-sm text-muted-foreground">
              <Tebal n={result.total.keluar} /> pasien rawat inap keluar, <Tebal n={result.total.rj} /> pasien rawat jalan
            </p>
          )}
        </div>
        {error ? (
          <ErrorState onRetry={reload} />
        ) : !result ? (
          <div className="divide-y">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="flex items-center gap-4 px-4 py-3">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="ml-auto h-4 w-1/2" />
              </div>
            ))}
          </div>
        ) : (
          // Muat ulang mempertahankan isi lama (redup), supaya halaman tidak melompat.
          <div className={cn("transition-opacity motion-reduce:transition-none", loading && "opacity-50")}>
            <Tabel result={result} idJudul={`${id}-judul`} />
          </div>
        )}
      </Card>

      {result && !error && (
        <div className="max-w-[85ch] space-y-3 text-xs leading-relaxed text-muted-foreground">
          <div data-uji="catatan">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <Info className="size-4 text-muted-foreground" aria-hidden />
              Catatan data
            </h2>
            <ul className="mt-1.5 list-disc space-y-1 pl-5">
              {catatanRl319(result).map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </div>
          <p>
            Menurut Juknis SIRS 6.3. Satu pendaftaran dihitung satu pasien. Pasien rawat jalan = laboratorium + radiologi + lain-lain (poliklinik dan IGD). Lama dirawat = tanggal keluar
            dikurangi tanggal masuk rawat inap. Sumber: SIMGOS, hanya dibaca.
          </p>
        </div>
      )}

      {bolehLihatPeta && sesiPeta > 0 && (
        <PemetaanRl319Sheet key={sesiPeta} open={petaBuka} onClose={() => setPetaBuka(false)} bolehUbah={bolehUbahPeta} onTersimpan={reload} />
      )}
    </div>
  );
}

const Tebal = ({ n }: { n: number }) => <span className="font-semibold text-foreground tabular-nums">{formatNumber(n)}</span>;
