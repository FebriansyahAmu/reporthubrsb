"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarRange, ChevronLeft, ChevronRight, LayoutGrid, RefreshCw, Search, SearchX, TableProperties, TriangleAlert, X } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { Card } from "@/components/shadcn/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/shadcn/empty";
import { Skeleton } from "@/components/shadcn/skeleton";
import type { JenisKunjungan } from "@/features/form-rm/registry";
import { apiGet } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { formatJam } from "@/lib/format";
import { useAsyncData } from "@/lib/useAsyncData";
import { useDebounce } from "@/lib/useDebounce";
import type { FormRmListResult } from "@/server/modules/form-rm/form-rm.types";
import { tafsirCari } from "@/features/form-rm/cari";
import { tambahHari } from "@/features/form-rm/riwayat";
import { BilahSaring, type RuanganJenis } from "./BilahSaring";
import { KartuPasien } from "./KartuPasien";
import { PilihanSegmen } from "./PilihanSegmen";
import { TabelPasien } from "./TabelPasien";
import {
  adaParam,
  COOKIE_SARING,
  COOKIE_TAMPILAN,
  keQuery,
  labelRentang,
  PATH_DAFTAR,
  saringBawaan,
  UMUR_SARING_DETIK,
  UMUR_TAMPILAN_DETIK,
  uraiSaring,
  type Kelengkapan,
  type SaringPasien,
  type Tampilan,
} from "./saring";

export type { RuanganJenis };

function ambilDaftar(f: SaringPasien, cari: string, semuaTanggal: boolean): Promise<FormRmListResult> {
  const p = new URLSearchParams({ from: f.dari, to: tambahHari(f.sampai, 1), page: String(f.halaman) });
  if (f.jenis) p.set("jenis", String(f.jenis));
  if (f.ruangan) p.set("ruangan", f.ruangan);
  if (f.kelengkapan !== "semua") p.set("kelengkapan", f.kelengkapan);
  if (cari) p.set("search", cari);
  if (semuaTanggal) p.set("semua", "1");
  return apiGet<FormRmListResult>(`/api/form-rm/list?${p.toString()}`);
}

function simpanCookie(nama: string, nilai: string, umur: number) {
  const aman = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${nama}=${encodeURIComponent(nilai)}; Path=${PATH_DAFTAR}; Max-Age=${umur}; SameSite=Strict${aman}`;
}

/**
 * Daftar per pasien (alur pasien lebih dulu, PRD §6.2): episode sasaran form
 * yang boleh dilihat dan masuk dalam rentang, beserta kelengkapan form wajibnya.
 * Tampil sebagai kartu atau tabel; pilihannya diingat di perangkat ini.
 */
export function DaftarPasienView({
  ruanganOpsi,
  jenisOpsi,
  hariIni,
  awal,
  awalTampilan,
}: {
  ruanganOpsi: RuanganJenis[];
  /** Jenis kunjungan sasaran form yang boleh dilihat (mis. IGD & Rawat Inap). */
  jenisOpsi: JenisKunjungan[];
  /** "YYYY-MM-DD" menurut WITA. */
  hariIni: string;
  /** Saringan terakhir dari cookie sesi; kalah oleh parameter URL. */
  awal: SaringPasien;
  awalTampilan: Tampilan;
}) {
  // Tombol Back memasang ulang komponen dengan props lama dari cache router, jadi URL dibaca di sini.
  const sp = useSearchParams();
  const [saring, setSaring] = useState(() => (adaParam(sp) ? uraiSaring(sp, hariIni) : awal));
  const [tampilan, setTampilan] = useState(awalTampilan);
  const [cariInput, setCariInput] = useState("");
  const cari = useDebounce(cariInput, 350).trim();
  // Pencarian semua tanggal atas permintaan; server juga melakukannya sendiri bila rentang tak punya hasil.
  const [mintaSemua, setMintaSemua] = useState(false);
  const bisaSemua = tafsirCari(cari) !== null;
  const semuaTanggal = mintaSemua && bisaSemua;

  // Kata kunci baru → kembali ke halaman 1 (kata kunci tidak termasuk `saring`).
  const [cariLama, setCariLama] = useState(cari);
  if (cariLama !== cari) {
    setCariLama(cari);
    if (!cari) setMintaSemua(false);
    setSaring((s) => ({ ...s, halaman: 1 }));
  }

  const ubah = (v: Partial<SaringPasien>) => setSaring((s) => ({ ...s, halaman: 1, ...v }));

  const qs = keQuery(saring, hariIni);
  useEffect(() => {
    const url = `${window.location.pathname}${qs ? `?${qs}` : ""}`;
    if (`${window.location.pathname}${window.location.search}` !== url) window.history.replaceState(null, "", url);
    simpanCookie(COOKIE_SARING, qs, UMUR_SARING_DETIK);
  }, [qs]);

  const { result, loading, error, reload } = useAsyncData<FormRmListResult>(() => ambilDaftar(saring, cari, semuaTanggal), [qs, cari, semuaTanggal]);

  const items = result?.data ?? [];
  const meta = result?.meta;
  const b = saringBawaan(hariIni);
  const adaSaringan = cariInput !== "" || keQuery({ ...saring, halaman: 1 }, hariIni) !== "";
  const aturUlang = () => {
    setCariInput("");
    setMintaSemua(false);
    setSaring(b);
  };

  const gantiCakupan = (semua: boolean) => {
    setMintaSemua(semua);
    ubah({});
  };

  return (
    <div className="space-y-4">
      <Card className="gap-3 p-3 shadow-xs">
        <BilahSaring
          saring={saring}
          hariIni={hariIni}
          cari={cariInput}
          jenisOpsi={jenisOpsi}
          ruanganOpsi={ruanganOpsi}
          onCari={setCariInput}
          onUbah={ubah}
        />
        <div className="flex flex-wrap items-center gap-2 border-t pt-3">
          <PilihanSegmen<Kelengkapan>
            label="Kelengkapan form wajib"
            value={saring.kelengkapan}
            onChange={(kelengkapan) => ubah({ kelengkapan })}
            items={[
              { value: "semua", label: "Semua", jumlah: result?.total },
              {
                value: "belum",
                label: "Belum lengkap",
                jumlah: result?.belumLengkapCount,
                ikon: <span className="size-1.5 rounded-full bg-warning max-sm:hidden" aria-hidden />,
              },
              {
                value: "lengkap",
                label: "Lengkap",
                jumlah: result?.lengkapCount,
                ikon: <span className="size-1.5 rounded-full bg-success max-sm:hidden" aria-hidden />,
              },
            ]}
            className="max-sm:w-full"
          />
          {adaSaringan && (
            <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={aturUlang}>
              <X data-icon="inline-start" aria-hidden />
              Atur ulang
            </Button>
          )}
          <div className="ml-auto flex items-center gap-2">
            <span className="text-xs tabular-nums text-muted-foreground">
              {result ? `Diperbarui ${formatJam(result.updatedAt)}` : "Memuat…"}
            </span>
            <Button variant="outline" size="icon" onClick={reload} aria-label="Muat ulang daftar" title="Muat ulang">
              <RefreshCw className={cn(loading && "animate-spin")} aria-hidden />
            </Button>
            <PilihanSegmen<Tampilan>
              label="Tampilan daftar"
              value={tampilan}
              onChange={(t) => {
                setTampilan(t);
                simpanCookie(COOKIE_TAMPILAN, t, UMUR_TAMPILAN_DETIK);
              }}
              items={[
                { value: "kartu", label: "Tampilan kartu", ikon: <LayoutGrid aria-hidden />, hanyaIkon: true },
                { value: "tabel", label: "Tampilan tabel", ikon: <TableProperties aria-hidden />, hanyaIkon: true },
              ]}
            />
          </div>
        </div>
      </Card>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {meta && !error && result && (
            <>
              {result.semuaTanggal && !semuaTanggal && `Tidak ada di ${labelRentang(saring.dari, saring.sampai)}. `}
              <span className="font-semibold tabular-nums text-foreground">{meta.total}</span>{" "}
              {result.semuaTanggal ? "kunjungan dari semua tanggal" : `pasien masuk ${labelRentang(saring.dari, saring.sampai)}`}
              {cari && ` yang cocok dengan “${cari}”`}
              {result.terpotong && ". Hasil dibatasi, perjelas kata kuncinya"}
            </>
          )}
        </p>
        {semuaTanggal ? (
          <Button variant="outline" size="xs" onClick={() => gantiCakupan(false)}>
            <CalendarRange data-icon="inline-start" aria-hidden />
            Batasi ke {labelRentang(saring.dari, saring.sampai)}
          </Button>
        ) : (
          bisaSemua &&
          result &&
          !result.semuaTanggal && (
            <Button variant="outline" size="xs" onClick={() => gantiCakupan(true)}>
              <Search data-icon="inline-start" aria-hidden />
              Cari di semua tanggal
            </Button>
          )
        )}
      </div>

      {error ? (
        <Pesan
          ikon={<TriangleAlert />}
          judul="Daftar pasien gagal dimuat"
          keterangan="Periksa koneksi ke SIMRS, lalu coba lagi."
          aksi={
            <Button size="sm" variant="outline" onClick={reload}>
              Coba lagi
            </Button>
          }
        />
      ) : !result ? (
        <Kerangka tampilan={tampilan} />
      ) : items.length === 0 ? (
        <Pesan
          ikon={<SearchX />}
          judul="Tidak ada pasien yang cocok"
          keterangan={
            result.semuaTanggal
              ? "Sudah dicari ke semua tanggal. Periksa ejaan nama atau nomornya, dan saringan layanan atau ruangan."
              : adaSaringan
                ? "Coba rentang tanggal, ruangan, atau kata kunci lain."
                : "Belum ada kunjungan dalam 7 hari terakhir."
          }
          aksi={
            adaSaringan ? (
              <Button size="sm" variant="outline" onClick={aturUlang}>
                Atur ulang saringan
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className={cn("transition-opacity", loading && "opacity-60")} aria-busy={loading}>
          {tampilan === "kartu" ? (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,18.5rem),1fr))] gap-3">
              {items.map((p) => (
                <li key={p.nopen} className="min-w-0">
                  <KartuPasien p={p} kunci={cari} />
                </li>
              ))}
            </ul>
          ) : (
            <TabelPasien items={items} kunci={cari} />
          )}
        </div>
      )}

      {meta && !error && meta.totalPages > 1 && (
        <Halaman
          halaman={meta.page}
          jumlah={meta.totalPages}
          nonaktif={loading}
          onPilih={(halaman) => {
            ubah({ halaman });
            window.scrollTo({ top: 0 });
          }}
        />
      )}
    </div>
  );
}

function Halaman({
  halaman,
  jumlah,
  nonaktif,
  onPilih,
}: {
  halaman: number;
  jumlah: number;
  nonaktif: boolean;
  onPilih: (h: number) => void;
}) {
  return (
    <nav aria-label="Halaman daftar pasien" className="flex items-center justify-center gap-3 sm:justify-end">
      <span className="text-sm tabular-nums text-muted-foreground">
        Halaman <span className="font-medium text-foreground">{halaman}</span> dari {jumlah}
      </span>
      <div className="flex gap-1.5">
        <Button variant="outline" size="sm" disabled={nonaktif || halaman <= 1} onClick={() => onPilih(halaman - 1)}>
          <ChevronLeft data-icon="inline-start" aria-hidden />
          Sebelumnya
        </Button>
        <Button variant="outline" size="sm" disabled={nonaktif || halaman >= jumlah} onClick={() => onPilih(halaman + 1)}>
          Berikutnya
          <ChevronRight data-icon="inline-end" aria-hidden />
        </Button>
      </div>
    </nav>
  );
}

function Pesan({ ikon, judul, keterangan, aksi }: { ikon: ReactNode; judul: string; keterangan: string; aksi?: ReactNode }) {
  return (
    <Card className="shadow-xs">
      <Empty className="py-10">
        <EmptyHeader>
          <EmptyMedia variant="icon">{ikon}</EmptyMedia>
          <EmptyTitle>{judul}</EmptyTitle>
          <EmptyDescription>{keterangan}</EmptyDescription>
        </EmptyHeader>
        {aksi && <EmptyContent>{aksi}</EmptyContent>}
      </Empty>
    </Card>
  );
}

function Kerangka({ tampilan }: { tampilan: Tampilan }) {
  if (tampilan === "tabel")
    return (
      <Card className="gap-0 divide-y py-0 shadow-xs" aria-hidden>
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-3.5">
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-4 w-2/5" />
              <Skeleton className="h-3 w-1/4" />
            </div>
            <Skeleton className="hidden h-4 w-40 sm:block" />
            <Skeleton className="h-7 w-20" />
          </div>
        ))}
      </Card>
    );
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,18.5rem),1fr))] gap-3" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <Card key={i} size="sm" className="shadow-xs">
          <div className="space-y-2 px-3">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-3 w-4/5" />
            <Skeleton className="mt-4 h-3 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="mt-4 h-1.5 w-full" />
            <Skeleton className="h-5 w-3/4" />
          </div>
        </Card>
      ))}
    </div>
  );
}
