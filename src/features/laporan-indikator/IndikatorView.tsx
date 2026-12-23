"use client";

import { useId, useMemo, useState } from "react";
import { AlertCircle, BedDouble, FileSpreadsheet, FileText, Info, Loader2, RefreshCw, TriangleAlert } from "lucide-react";
import { ErrorState } from "@/components/feedback/States";
import { Button } from "@/components/shadcn/button";
import { Card } from "@/components/shadcn/card";
import { Skeleton } from "@/components/shadcn/skeleton";
import { PilihanSegmen } from "@/features/form-rm/daftar-pasien/PilihanSegmen";
import { PemilihPeriodeRl311 } from "@/features/laporan-rl311/PemilihPeriodeRl311";
import { pilihanAwalRl311, type PilihanRl311 } from "@/features/laporan-rl311/periode";
import { bulanDari, geserBulan } from "@/features/laporan-rl32/periode";
import { apiGet } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { downloadFromEndpoint } from "@/lib/download";
import { formatJam, formatNumber, tanggalHariIniWita } from "@/lib/format";
import { useAsyncData } from "@/lib/useAsyncData";
import {
  daftarIndikator,
  INFO_LAPORAN,
  LABEL_METODE,
  METODE_HP,
  type JenisLaporan,
  type KunciIndikator,
  type MetodeHp,
} from "@/server/modules/indikator-ranap/indikator.constants";
import type { IndikatorResult } from "@/server/modules/indikator-ranap/indikator.types";
import { angka1 } from "./format";
import { GrafikTren } from "./GrafikTren";
import { FormulirRl12, FormulirRl31, KeteranganPanah, TabelBulanan, TabelRuangan } from "./TabelIndikator";
import { TempatTidurSheet } from "./TempatTidurSheet";

type Tampilan = "formulir" | "ruang" | "bulan";

/** RL 1.2 tahunan → tahun lalu; RL 3.1 bulanan → bulan lalu. */
function pilihanAwal(jenis: JenisLaporan, hariIni: string): PilihanRl311 {
  if (jenis === "rl12") return pilihanAwalRl311(hariIni);
  return { mode: "bulan", ...geserBulan(bulanDari(hariIni), -1) };
}

const JUDUL: Record<Tampilan, string> = {
  formulir: "Indikator pelayanan",
  ruang: "Dasar hitung per ruang",
  bulan: "Seluruh rumah sakit per bulan",
};

export function IndikatorView({ jenis, bolehLihatTt, bolehUbahTt }: { jenis: JenisLaporan; bolehLihatTt: boolean; bolehUbahTt: boolean }) {
  const id = useId();
  const hariIni = useMemo(() => tanggalHariIniWita(), []);
  const [pilihan, setPilihan] = useState<PilihanRl311>(() => pilihanAwal(jenis, hariIni));
  const [metode, setMetode] = useState<MetodeHp>("sensus");
  const [tampilan, setTampilan] = useState<Tampilan>("formulir");
  const [indikator, setIndikator] = useState<KunciIndikator>("bor");
  const [ttBuka, setTtBuka] = useState(false);
  const [sesiTt, setSesiTt] = useState(0);
  const [mengunduh, setMengunduh] = useState<"" | "xlsx" | "pdf">("");
  const [galatUnduh, setGalatUnduh] = useState<string | null>(null);

  const query = new URLSearchParams({ tahun: String(pilihan.tahun), hp: metode });
  if (pilihan.mode === "bulan") query.set("bulan", String(pilihan.bulan));
  const alamat = `/api/laporan/${jenis}?${query}`;
  const { result, loading, error, reload } = useAsyncData<IndikatorResult>(() => apiGet<IndikatorResult>(alamat), [alamat]);
  const siap = !loading && !error && !!result;
  const kode = INFO_LAPORAN[jenis].kode;

  const bukaTt = () => {
    setSesiTt((n) => n + 1);
    setTtBuka(true);
  };

  async function unduh(format: "xlsx" | "pdf") {
    setMengunduh(format);
    setGalatUnduh(null);
    try {
      await downloadFromEndpoint(`/api/laporan/${jenis}/export?${query}&format=${format}`, `${INFO_LAPORAN[jenis].berkas}.${format}`);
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

  const infoTren = daftarIndikator("bulan").find((i) => i.key === indikator)!;
  const Formulir = jenis === "rl12" ? FormulirRl12 : FormulirRl31;
  const Tabel = tampilan === "ruang" ? TabelRuangan : tampilan === "bulan" ? TabelBulanan : Formulir;

  return (
    <div className="space-y-4">
      <Card className="gap-3 p-4 shadow-xs">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <PemilihPeriodeRl311 nilai={pilihan} onChange={setPilihan} hariIni={hariIni} />
          <div className="flex flex-wrap items-center gap-2">
            {bolehLihatTt && (
              <Button size="sm" variant="outline" className="pointer-coarse:h-11" onClick={bukaTt}>
                <BedDouble aria-hidden />
                Tempat tidur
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
            items={[
              { value: "formulir", label: `Formulir ${kode}` },
              { value: "ruang", label: "Per ruang" },
              { value: "bulan", label: "Per bulan" },
            ]}
          />
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground" aria-hidden>
              Hari perawatan
            </span>
            <PilihanSegmen<MetodeHp>
              label="Cara menghitung hari perawatan"
              itemClassName="pointer-coarse:h-11"
              value={metode}
              onChange={setMetode}
              items={METODE_HP.map((m) => ({ value: m, label: LABEL_METODE[m] }))}
            />
          </div>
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

      {result && result.catatan.tanpaTempatTidur.length > 0 && (
        <div data-uji="tanpa-tt" className="flex flex-col gap-3 rounded-lg bg-warning-soft px-4 py-3 text-sm sm:flex-row sm:items-start">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning-ink" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-warning-ink">Ada ruang berpasien yang tempat tidurnya masih 0</p>
            <p className="mt-0.5 text-muted-foreground">
              {result.catatan.tanpaTempatTidur.join(", ")}. Hari perawatannya ikut dihitung tetapi tempat tidurnya tidak, jadi BOR rumah sakit terbaca terlalu tinggi.
              {!bolehLihatTt && " Minta petugas yang memegang izin Pemetaan Laporan RL untuk mengisinya."}
            </p>
          </div>
          {bolehLihatTt && (
            <Button variant="outline" size="sm" className="bg-background pointer-coarse:h-11" onClick={bukaTt}>
              Isi tempat tidur
            </Button>
          )}
        </div>
      )}

      <Card className="gap-0 overflow-hidden p-0 shadow-xs" aria-busy={loading}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b px-4 py-3">
          <h2 id={`${id}-judul`} className="font-semibold">
            {JUDUL[tampilan]}
          </h2>
          {result && !error && (
            <p data-uji="ringkasan" className="text-sm text-muted-foreground">
              <Angka n={result.total.dasar.hariPerawatan} /> hari perawatan, <Angka n={result.total.dasar.keluar} /> pasien keluar, <Angka n={result.total.dasar.tempatTidur} /> tempat
              tidur
            </p>
          )}
        </div>
        {error ? (
          <ErrorState onRetry={reload} />
        ) : !result ? (
          <div className="divide-y">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="flex items-center gap-4 px-4 py-3">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="ml-auto h-4 w-2/3" />
              </div>
            ))}
          </div>
        ) : (
          // Muat ulang mempertahankan isi lama (redup), supaya halaman tidak melompat.
          <div className={cn("transition-opacity motion-reduce:transition-none", loading && "opacity-50")}>
            <Tabel r={result} idJudul={`${id}-judul`} />
            {tampilan === "formulir" && <KeteranganPanah />}
          </div>
        )}
      </Card>

      {result && !error && result.tren.length > 1 && (
        <Card className="gap-3 p-4 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
            <div>
              <h2 className="font-semibold">
                {infoTren.singkatan} per bulan, {result.periode.from.slice(0, 4)}
              </h2>
              <p className="text-sm text-muted-foreground">{infoTren.arti}, seluruh rumah sakit</p>
            </div>
            <PilihanSegmen<KunciIndikator>
              label="Indikator pada grafik"
              itemClassName="pointer-coarse:h-11"
              value={indikator}
              onChange={setIndikator}
              items={daftarIndikator("bulan").map((i) => ({ value: i.key, label: i.singkatan }))}
            />
          </div>
          <div className={cn("transition-opacity motion-reduce:transition-none", loading && "opacity-50")}>
            <GrafikTren
              info={infoTren}
              titik={result.tren.map((t) => ({ kunci: t.kunci, nilai: t.nilai[indikator] }))}
              sorot={result.satuan === "bulan" ? result.periode.from.slice(0, 7) : null}
            />
          </div>
        </Card>
      )}

      {result && !error && <Catatan r={result} />}

      {bolehLihatTt && sesiTt > 0 && (
        <TempatTidurSheet
          key={sesiTt}
          open={ttBuka}
          onClose={() => setTtBuka(false)}
          bolehUbah={bolehUbahTt}
          bulanAwal={pilihan.mode === "bulan" ? { tahun: pilihan.tahun, bulan: pilihan.bulan } : { tahun: pilihan.tahun, bulan: 1 }}
          hariIni={hariIni}
          onTersimpan={reload}
        />
      )}
    </div>
  );
}

const Angka = ({ n }: { n: number }) => <span className="font-semibold text-foreground tabular-nums">{angka1(n)}</span>;

/** Cara hitung dan hal pada data yang memengaruhi angkanya. */
function Catatan({ r }: { r: IndikatorResult }) {
  const c = r.catatan;
  const dariMaster = r.ruangan.some((x) => x.sumberTt === "master" && x.dasar.tempatTidur > 0);
  const butir = [
    r.periode.berjalan && `Periode ini belum berakhir: dihitung sampai hari ini (${formatNumber(r.periode.hari)} hari), hari yang belum terjadi tidak ikut menjadi pembagi.`,
    dariMaster && "Sebagian ruang memakai jumlah tempat tidur di master SIMGOS saat ini. Tetapkan menurut SK Direktur di panel Tempat tidur supaya laporan bulan lalu tidak berubah bila master diubah.",
    c.tebakan.length > 0 && `Belum dipetakan di RL 3.2, kelompoknya diperkirakan dari nama: ${c.tebakan.join(", ")}.`,
    c.dikecualikan.length > 0 && `Tidak dilaporkan menurut pemetaan RL 3.2: ${c.dikecualikan.join(", ")}.`,
    c.hariDiLuarRl32 > 0 && `${formatNumber(c.hariDiLuarRl32)} hari perawatan di bed ekstra, transit, atau tanpa bed ikut dihitung. RL 3.2 tidak menghitungnya, jadi totalnya bisa berbeda.`,
    c.tanpaCaraPulang > 0 && `${formatNumber(c.tanpaCaraPulang)} pasien keluar tanpa catatan cara pulang di SIMGOS dihitung sebagai keluar hidup.`,
    !r.ttSiap && "Tabel jumlah tempat tidur belum dibuat di database aplikasi, jadi semua jumlahnya dari SIMGOS.",
  ].filter((x): x is string => !!x);
  return (
    <div className="max-w-[85ch] space-y-3 text-xs leading-relaxed text-muted-foreground">
      {butir.length > 0 && (
        <div data-uji="catatan">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <Info className="size-4 text-muted-foreground" aria-hidden />
            Catatan data
          </h2>
          <ul className="mt-1.5 list-disc space-y-1 pl-5">
            {butir.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </div>
      )}
      <p>
        Rumus menurut Juknis SIRS 6.3. BOR = hari perawatan × 100 ÷ (tempat tidur × hari). ALOS = lama dirawat ÷ pasien keluar. BTO = pasien keluar ÷ tempat tidur. TOI = (tempat tidur ×
        hari − hari perawatan) ÷ pasien keluar. NDR dan GDR per 1.000 pasien keluar. Pasien keluar = hidup dan mati, tanpa pindah ruang. Sumber: SIMGOS, hanya dibaca.
      </p>
    </div>
  );
}
