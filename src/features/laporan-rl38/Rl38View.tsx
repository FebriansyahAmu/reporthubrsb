"use client";

import { useMemo, useState } from "react";
import { AlertCircle, AlertTriangle, ChevronRight, FileSpreadsheet, FileText, Loader2, RefreshCw, Route } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Card } from "@/components/shadcn/card";
import { Checkbox } from "@/components/shadcn/checkbox";
import { Skeleton } from "@/components/shadcn/skeleton";
import { EmptyState, ErrorState } from "@/components/feedback/States";
import { Switch } from "@/components/ui/Switch";
import { PilihanSegmen } from "@/features/form-rm/daftar-pasien/PilihanSegmen";
import { PemilihPeriode } from "@/features/laporan-rl32/PemilihPeriode";
import { pilihanAwal, rentangPilihan, type PilihanPeriode } from "@/features/laporan-rl32/periode";
import { apiGet } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { downloadFromEndpoint } from "@/lib/download";
import { formatJam, formatNumber, tanggalHariIniWita } from "@/lib/format";
import { useAsyncData } from "@/lib/useAsyncData";
import { BUTIR_RL38 } from "@/server/modules/rl38/rl38.constants";
import type { HasilPeriksa, Rl38Result } from "@/server/modules/rl38/rl38.types";
import { PemetaanRl38Drawer } from "./PemetaanRl38Drawer";
import { TabelFormulir, TabelSirs, TabelTindakan } from "./TabelRl38";

type Tampilan = "formulir" | "sirs" | "tindakan";

export function Rl38View({ bolehLihatPeta, bolehUbahPeta }: { bolehLihatPeta: boolean; bolehUbahPeta: boolean }) {
  const hariIni = useMemo(() => tanggalHariIniWita(), []);
  const [pilihan, setPilihan] = useState<PilihanPeriode>(() => pilihanAwal(hariIni));
  const [tampilan, setTampilan] = useState<Tampilan>("formulir");
  const [semuaBaris, setSemuaBaris] = useState(false);
  const [gabung, setGabung] = useState(false);
  const [petaBuka, setPetaBuka] = useState(false);
  const [mengunduh, setMengunduh] = useState<"" | "xlsx" | "pdf">("");
  const [galatUnduh, setGalatUnduh] = useState<string | null>(null);

  const { from, to } = rentangPilihan(pilihan);
  const { result, loading, error, reload } = useAsyncData<Rl38Result>(
    () => apiGet<Rl38Result>(`/api/laporan/rl38?${new URLSearchParams({ from, to })}`),
    [from, to],
  );
  const adaTindakan = !!result && result.total.lk + result.total.pr > 0;
  const belum = (result?.tindakan ?? []).filter((t) => t.status === "belum" && t.lk + t.pr > 0);

  async function unduh(format: "xlsx" | "pdf") {
    setMengunduh(format);
    setGalatUnduh(null);
    try {
      const p = new URLSearchParams({ from, to, format });
      if (format === "xlsx") p.set("baris", semuaBaris ? "semua" : "terisi");
      if (gabung) p.set("hitungJenis", "gabung");
      await downloadFromEndpoint(`/api/laporan/rl38/export?${p}`, `RL-3.8.${format}`);
    } catch (e) {
      setGalatUnduh(e instanceof Error ? e.message : "Gagal mengunduh laporan.");
    } finally {
      setMengunduh("");
    }
  }
  const tombolUnduh = (format: "xlsx" | "pdf", label: string, Ikon: typeof FileText) => (
    <Button
      variant={format === "xlsx" ? "default" : "outline"}
      disabled={loading || error || !result || mengunduh !== ""}
      onClick={() => unduh(format)}
    >
      {mengunduh === format ? <Loader2 className="animate-spin" aria-hidden /> : <Ikon aria-hidden />}
      {label}
    </Button>
  );

  return (
    <div className="space-y-4">
      <Card className="gap-4 p-4 shadow-xs">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <PemilihPeriode nilai={pilihan} onChange={setPilihan} hariIni={hariIni} idAwalan="rl38" />
          <div className="flex flex-wrap items-center gap-2">
            {bolehLihatPeta && (
              <Button variant="outline" onClick={() => setPetaBuka(true)}>
                <Route aria-hidden />
                Pemetaan pemeriksaan
              </Button>
            )}
            {tombolUnduh("pdf", "Unduh PDF", FileText)}
            {tombolUnduh("xlsx", "Unduh Excel", FileSpreadsheet)}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t pt-3">
          <PilihanSegmen<Tampilan>
            label="Tampilan laporan"
            value={tampilan}
            onChange={setTampilan}
            items={[
              { value: "formulir", label: "Formulir RL 3.8" },
              { value: "sirs", label: "Input SIRS" },
              { value: "tindakan", label: "Per tindakan" },
            ]}
          />
          {/* Tampil di semua tampilan karena juga menentukan isi Excel. */}
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <Switch checked={semuaBaris} onChange={setSemuaBaris} />
            Sertakan baris 0 di formulir dan Excel
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground pointer-coarse:min-h-11">
            <Checkbox checked={gabung} onCheckedChange={setGabung} />
            Gabungkan Hitung Jenis Lekosit jadi satu angka
          </label>
          <p className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground" aria-live="polite">
            {result && !loading ? `${result.judulPeriode}, diperbarui pukul ${formatJam(result.updatedAt)}` : "Memuat…"}
            <Button variant="ghost" size="icon-sm" aria-label="Muat ulang" title="Muat ulang" onClick={() => reload()}>
              <RefreshCw className={cn(loading && "animate-spin")} aria-hidden />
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
        <div className="flex flex-col gap-3 rounded-lg bg-warning-soft px-4 py-3 text-sm sm:flex-row sm:items-start">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning-ink" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Ada pemeriksaan yang belum dipetakan</p>
            <p className="mt-0.5 text-muted-foreground">
              {belum.map((t) => `${t.nama} (${formatNumber(t.lk + t.pr)})`).join(", ")} belum masuk laporan.
              {!bolehLihatPeta && " Minta petugas yang memegang izin Pemetaan Laporan RL untuk mengaturnya."}
            </p>
          </div>
          {bolehLihatPeta && (
            <Button variant="outline" size="sm" onClick={() => setPetaBuka(true)}>
              Atur pemetaan
            </Button>
          )}
        </div>
      )}

      <Ringkasan result={loading ? null : result} />

      <Card className="gap-0 p-0 shadow-xs" aria-busy={loading}>
        {loading ? (
          <div className="divide-y">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="flex items-center gap-4 px-4 py-3">
                <Skeleton className="h-4 w-52" />
                <Skeleton className="h-4 flex-1" />
              </div>
            ))}
          </div>
        ) : error || !result ? (
          <ErrorState onRetry={reload} />
        ) : tampilan === "tindakan" ? (
          result.tindakan.length === 0 ? (
            <Kosong />
          ) : (
            <TabelTindakan result={result} />
          )
        ) : !adaTindakan && (!semuaBaris || tampilan === "sirs") ? (
          <Kosong />
        ) : tampilan === "sirs" ? (
          <TabelSirs result={result} gabung={gabung} />
        ) : (
          <TabelFormulir result={result} semua={semuaBaris} gabung={gabung} />
        )}
      </Card>

      {!loading && result && result.periksa.length > 0 && <PerluDiperiksa daftar={result.periksa} />}

      <p className="max-w-[80ch] text-xs leading-relaxed text-muted-foreground">
        Sumber: SIMGOS (hanya dibaca). Jumlah dihitung dari tindakan yang dikerjakan di ruang laboratorium; tindakan panel
        seperti Darah Rutin dihitung di setiap baris pemeriksaannya. Nilai rata-rata adalah jumlah angka hasil dibagi banyaknya
        hasil (Juknis SIRS 6.3), dihitung per komponen bila satu baris memuat beberapa zat seperti Hitung Jenis Lekosit. Pemeriksaan yang hasilnya
        bukan angka menampilkan banyaknya tiap hasil; Widal Positif bila ada titer di atas nilai rujukan lab (1/80), dan HIV menurut kesimpulan alat uji tiap pemeriksaan.
        {result?.periode.berjalan && " Periode ini belum berakhir, jadi angkanya masih bertambah."}
      </p>

      <PemetaanRl38Drawer open={petaBuka} onClose={() => setPetaBuka(false)} bolehUbah={bolehUbahPeta} onTersimpan={reload} />
    </div>
  );
}

const Kosong = () => (
  <EmptyState title="Tidak ada pemeriksaan" description="Tidak ada tindakan laboratorium pada periode ini. Pilih periode lain." />
);

function Ringkasan({ result }: { result: Rl38Result | null }) {
  const t = result?.total;
  const terisi = result?.baris.filter((b) => b.nilai.lk + b.nilai.pr > 0).length;
  const butir: { label: string; nilai: number | undefined; ket: string }[] = [
    {
      label: "Tindakan laboratorium",
      nilai: t && t.lk + t.pr,
      ket: t ? `${formatNumber(t.lk)} laki-laki, ${formatNumber(t.pr)} perempuan` : "",
    },
    { label: "Baris formulir terisi", nilai: terisi, ket: `dari ${BUTIR_RL38.length} baris` },
    { label: "Belum ada hasil", nilai: result?.tanpaHasil, ket: "tetap dihitung di jumlah" },
    { label: "Dicatat di luar lab", nilai: result?.luarLab, ket: "IGD dan ruang rawat, tidak dihitung" },
  ];
  return (
    <Card className="p-0 shadow-xs">
      <dl className="grid grid-cols-2 gap-px bg-border lg:grid-cols-4">
        {butir.map((b) => (
          <div key={b.label} className="bg-card px-4 py-3">
            <dt className="text-xs text-muted-foreground">{b.label}</dt>
            <dd className="mt-1">
              {b.nilai === undefined ? (
                <Skeleton className="h-7 w-16" />
              ) : (
                <span className="text-xl font-semibold tabular-nums">{formatNumber(b.nilai)}</span>
              )}
              <span className="block text-xs text-muted-foreground">{b.ket}</span>
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

const waktuId = (w: string) => `${w.slice(8, 10)}/${w.slice(5, 7)}/${w.slice(0, 4)} ${w.slice(11)}`;

const LABEL_ALASAN: Record<HasilPeriksa["alasan"], string> = {
  kisaran: "Di luar kisaran lazim",
  titer: "Titer tidak lazim",
  kesimpulan: "Perlu kesimpulan lab",
  bukanAngka: "Bukan angka",
};

/** Angka yang tampak salah ketik atau tak terbaca — dibetulkan di SIMGOS, bukan di sini. */
function PerluDiperiksa({ daftar }: { daftar: HasilPeriksa[] }) {
  const n = daftar.reduce((s, p) => s + p.n, 0);
  return (
    <Card className="p-0 shadow-xs">
      <details className="group" data-periksa>
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset [&::-webkit-details-marker]:hidden">
          <ChevronRight className="size-4 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none" aria-hidden />
          <span className="font-medium">Hasil yang perlu diperiksa</span>
          <Badge variant="warning">{formatNumber(n)}</Badge>
        </summary>
        <div className="border-t px-4 pt-3">
          <p className="max-w-[80ch] text-xs text-muted-foreground">
            Angka di luar kisaran lazim ikut menggeser rata-rata, dan titer yang tidak lazim tetap dihitung apa adanya. Hasil
            yang bukan angka tidak masuk rata-rata. Betulkan di SIMGOS bila memang salah ketik, lalu muat ulang laporan ini.
          </p>
        </div>
        <ul className="divide-y px-4 pb-1">
          {daftar.map((p) => (
            <li key={`${p.parameterId}:${p.hasil}`} className="grid gap-x-4 gap-y-1 py-2.5 text-sm sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
              <span className="min-w-0">
                {p.baris}
                <span className="block text-xs text-muted-foreground">{p.parameter}</span>
              </span>
              <span className="flex items-start gap-2">
                <strong className="font-semibold tabular-nums">{p.hasil}</strong>
                <Badge variant={p.alasan === "bukanAngka" ? "secondary" : "warning"}>
                  {LABEL_ALASAN[p.alasan]}
                </Badge>
              </span>
              <span className="text-xs text-muted-foreground tabular-nums sm:text-right">
                {p.alasan === "kesimpulan" && `${formatNumber(p.n)} pemeriksaan. Nomor kunjungan tidak ditampilkan karena status HIV bersifat rahasia.`}
                {p.lokasi.map((l) => (
                  <span key={`${l.kunjungan}-${l.waktu}`} className="block">
                    Kunjungan {l.kunjungan}, {waktuId(l.waktu)}
                  </span>
                ))}
                {p.n > p.lokasi.length && p.lokasi.length > 0 && <span className="block">dan {formatNumber(p.n - p.lokasi.length)} lainnya</span>}
              </span>
            </li>
          ))}
        </ul>
      </details>
    </Card>
  );
}
