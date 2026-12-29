"use client";

import { useId, useMemo, useRef, useState } from "react";
import { AlertCircle, FileSpreadsheet, Info, Loader2, Pill, RefreshCw, Search, TriangleAlert, X } from "lucide-react";
import { ErrorState } from "@/components/feedback/States";
import { Button } from "@/components/shadcn/button";
import { Card } from "@/components/shadcn/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/shadcn/empty";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/shadcn/input-group";
import { Skeleton } from "@/components/shadcn/skeleton";
import { PilihanSegmen } from "@/features/form-rm/daftar-pasien/PilihanSegmen";
import { PilSaring } from "@/features/komite-keperawatan/daftar/PilSaring";
import { pilihanAwal, rentangPilihan, type PilihanPeriode } from "@/features/laporan-rl32/periode";
import { apiGet } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { downloadFromEndpoint } from "@/lib/download";
import { formatJam, formatNumber, tanggalHariIniWita } from "@/lib/format";
import { useAsyncData } from "@/lib/useAsyncData";
import { useDebounce } from "@/lib/useDebounce";
import { KUNCI_LAYANAN, LAYANAN_PPRA, type LayananPpra } from "@/server/modules/ppra/ppra.constants";
import { catatanPpra, teksCek } from "@/server/modules/ppra/ppra.dokumen";
import { namaZat } from "@/server/modules/ppra/ppra.hitung";
import type { PpraResult } from "@/server/modules/ppra/ppra.types";
import { DaftarObatSheet } from "./DaftarObatSheet";
import { PeriodePpra } from "./PeriodePpra";
import { Halaman, TabelPpra } from "./TabelPpra";

type PilihanLayanan = LayananPpra | "semua";

export function PpraView({ bolehUnduh, bolehAtur }: { bolehUnduh: boolean; bolehAtur: boolean }) {
  const id = useId();
  const hariIni = useMemo(() => tanggalHariIniWita(), []);
  const refKartu = useRef<HTMLDivElement>(null);
  const [periode, setPeriode] = useState<PilihanPeriode>(() => pilihanAwal(hariIni));
  const [layanan, setLayanan] = useState<PilihanLayanan>("semua");
  const [obat, setObat] = useState("");
  const [ketikan, setKetikan] = useState("");
  const cari = useDebounce(ketikan.trim(), 400);
  const [obatBuka, setObatBuka] = useState(false);
  const [sesiObat, setSesiObat] = useState(0);
  const [mengunduh, setMengunduh] = useState(false);
  const [galatUnduh, setGalatUnduh] = useState<string | null>(null);

  const { from, to } = rentangPilihan(periode);
  const saringan = new URLSearchParams({ from, to, layanan, obat, cari }).toString();
  // Saringan berubah = kembali ke halaman 1, juga bila nanti dikembalikan ke saringan semula.
  const [hal, setHal] = useState({ saringan, ke: 1 });
  if (hal.saringan !== saringan) setHal({ saringan, ke: 1 });
  const halaman = hal.saringan === saringan ? hal.ke : 1;
  const { result, loading, error, reload } = useAsyncData<PpraResult>(() => apiGet<PpraResult>(`/api/laporan/ppra?${saringan}&halaman=${halaman}`), [saringan, halaman]);
  const siap = !loading && !error && !!result;
  const cek = result ? teksCek(result) : "";
  const tersaring = layanan !== "semua" || obat !== "" || cari !== "";

  const bukaObat = () => {
    setSesiObat((n) => n + 1);
    setObatBuka(true);
  };
  const aturUlang = () => {
    setLayanan("semua");
    setObat("");
    setKetikan("");
  };
  const pindah = (ke: number) => {
    setHal({ saringan, ke });
    refKartu.current?.scrollIntoView({ block: "start" });
  };

  async function unduh() {
    setMengunduh(true);
    setGalatUnduh(null);
    try {
      await downloadFromEndpoint(`/api/laporan/ppra/export?${saringan}`, "Laporan-PPRA.xlsx");
    } catch (e) {
      setGalatUnduh(e instanceof Error ? e.message : "Gagal mengunduh laporan.");
    } finally {
      setMengunduh(false);
    }
  }

  // Zat yang sedang dipilih tetap ada di daftar walau tidak diresepkan pada periode ini.
  const zat = result?.ringkas.obat ?? [];
  const opsiZat = (obat && !zat.some((z) => z.id === obat) ? [...zat, { id: obat, nama: namaZat(obat), item: 0 }] : zat).map((z) => ({
    value: z.id,
    label: `${z.nama} (${formatNumber(z.item)})`,
  }));

  return (
    <div className="space-y-4">
      <Card className="gap-3 p-4 shadow-xs">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <PeriodePpra nilai={periode} onChange={setPeriode} hariIni={hariIni} />
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" className="pointer-coarse:h-11" onClick={bukaObat}>
              <Pill aria-hidden />
              Daftar obat
            </Button>
            {bolehUnduh && (
              <Button size="sm" className="pointer-coarse:h-11" disabled={!siap || result.ringkas.item === 0 || mengunduh} onClick={unduh}>
                {mengunduh ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : <FileSpreadsheet aria-hidden />}
                Unduh Excel
              </Button>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t pt-3" role="search" aria-label="Saring resep">
          <PilihanSegmen<PilihanLayanan>
            label="Layanan"
            itemClassName="pointer-coarse:h-11"
            value={layanan}
            onChange={setLayanan}
            items={(["semua", ...KUNCI_LAYANAN] as const).map((l) => ({
              value: l,
              label: l === "semua" ? "Semua" : LAYANAN_PPRA[l].label,
              jumlah: result?.ringkas.layanan[l],
            }))}
          />
          <PilSaring label="Antibiotik" kosong="Semua antibiotik" value={obat} onChange={setObat} grup={[{ opsi: opsiZat }]} />
          <InputGroup className="h-7 min-w-0 flex-1 basis-52 bg-background pointer-coarse:h-11 sm:max-w-64">
            <InputGroupAddon>
              <Search className="size-3.5" aria-hidden />
            </InputGroupAddon>
            <InputGroupInput
              type="text"
              inputMode="search"
              value={ketikan}
              maxLength={60}
              onChange={(e) => setKetikan(e.target.value)}
              placeholder="Nama pasien atau No. RM"
              aria-label="Cari nama pasien atau nomor rekam medis"
              autoComplete="off"
              spellCheck={false}
              className="text-[0.8rem]"
            />
            {ketikan && (
              <InputGroupAddon align="inline-end">
                <InputGroupButton size="icon-xs" aria-label="Hapus kata kunci" onClick={() => setKetikan("")}>
                  <X aria-hidden />
                </InputGroupButton>
              </InputGroupAddon>
            )}
          </InputGroup>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground sm:ml-auto" aria-live="polite">
            {siap ? `Diperbarui pukul ${formatJam(result.updatedAt)}` : loading ? "Memuat…" : ""}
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

      {cek && (
        <div data-uji="perlu-cek" className="flex flex-col gap-3 rounded-lg bg-warning-soft px-4 py-3 text-sm sm:flex-row sm:items-start">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning-ink" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-warning-ink">Ada obat yang mirip antibiotik dan belum dihitung</p>
            <p className="mt-0.5 text-muted-foreground">
              {cek}. Tentukan apakah obatnya antibiotik.
              {!bolehAtur && " Minta petugas yang memegang izin ubah Laporan PPRA untuk mengaturnya."}
            </p>
          </div>
          {bolehAtur && (
            <Button variant="outline" size="sm" className="bg-background pointer-coarse:h-11" onClick={bukaObat}>
              Tentukan
            </Button>
          )}
        </div>
      )}

      <Card ref={refKartu} className="scroll-mt-20 gap-0 overflow-hidden p-0 shadow-xs" aria-busy={loading}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b px-4 py-3">
          <h2 id={`${id}-judul`} className="font-semibold">
            {result ? `Resep antibiotik, ${result.judulPeriode}` : "Resep antibiotik"}
          </h2>
          {result && !error && (
            <p data-uji="ringkasan" className="text-sm text-muted-foreground">
              <Tebal n={result.ringkas.item} /> antibiotik dalam <Tebal n={result.ringkas.resep} /> resep untuk <Tebal n={result.ringkas.pasien} /> pasien
            </p>
          )}
        </div>
        {error ? (
          <ErrorState onRetry={reload} />
        ) : !result ? (
          <Kerangka />
        ) : (
          // Muat ulang mempertahankan isi lama (redup), supaya halaman tidak melompat.
          <div className={cn("@container transition-opacity motion-reduce:transition-none", loading && "opacity-50")}>
            {result.baris.length === 0 ? (
              <Empty className="py-14">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Pill aria-hidden />
                  </EmptyMedia>
                  <EmptyTitle>Tidak ada resep antibiotik</EmptyTitle>
                  <EmptyDescription>{tersaring ? "Tidak ada yang cocok dengan saringan ini." : "Belum ada antibiotik yang diresepkan pada periode ini."}</EmptyDescription>
                </EmptyHeader>
                {tersaring && (
                  <Button size="sm" variant="outline" className="pointer-coarse:h-11" onClick={aturUlang}>
                    Atur ulang saringan
                  </Button>
                )}
              </Empty>
            ) : (
              <>
                <TabelPpra baris={result.baris} mulai={(result.halaman.ke - 1) * result.halaman.ukuran + 1} idJudul={`${id}-judul`} />
                <Halaman {...result.halaman} total={result.ringkas.item} onPindah={pindah} />
              </>
            )}
          </div>
        )}
      </Card>

      {result && !error && (
        <div data-uji="catatan" className="max-w-[85ch] text-xs leading-relaxed text-muted-foreground">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <Info className="size-4 text-muted-foreground" aria-hidden />
            Catatan data
          </h2>
          <ul className="mt-1.5 list-disc space-y-1 pl-5">
            {catatanPpra(result).map((b) => (
              <li key={b}>{b}</li>
            ))}
            <li>Sumber: SIMGOS, hanya dibaca.{bolehUnduh && " Berkas Excel memuat data pasien, jadi setiap unduhan dicatat."}</li>
          </ul>
        </div>
      )}

      {sesiObat > 0 && <DaftarObatSheet key={sesiObat} open={obatBuka} onClose={() => setObatBuka(false)} bolehUbah={bolehAtur} onTersimpan={reload} />}
    </div>
  );
}

const Tebal = ({ n }: { n: number }) => <span className="font-semibold text-foreground tabular-nums">{formatNumber(n)}</span>;

const Kerangka = () => (
  <div className="divide-y">
    {Array.from({ length: 8 }, (_, i) => (
      <div key={i} className="flex items-center gap-4 px-4 py-3.5">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-40" />
        <Skeleton className="ml-auto h-4 w-1/3" />
      </div>
    ))}
  </div>
);
