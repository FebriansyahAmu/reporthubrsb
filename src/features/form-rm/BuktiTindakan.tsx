"use client";

import { memo, useDeferredValue, useId, useMemo, useState } from "react";
import { ChevronRight, ChevronsDownUp, ChevronsUpDown, ListPlus, Search, Undo2, UserRoundX } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, InputWithIcon, Select } from "@/components/ui/Field";
import { cn } from "@/lib/cn";
import { useTerkunci } from "@/features/form-rm/isian/kunci";
import { KONTROL, TOMBOL_KECIL } from "@/features/form-rm/isian/langkah/bagian";
import {
  hariTanggal,
  keteranganDari,
  MAKS_KETERANGAN,
  perTanggal,
  pisahWaktuBukti,
  saringTindakan,
  type TindakanBukti,
} from "./bukti.constants";

/** Sampai sekian baris semua tanggal langsung terbuka; lebih dari itu hanya tanggal pertama. */
const BARIS_BUKA_SEMUA = 30;

/** Baris judul <details> (penanda lipat sendiri, menempel di samping judul). */
export const RINGKAS_DETAILS = cn(
  "flex cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1 rounded-[var(--radius-md)] px-3 py-2.5 text-sm text-fg transition-colors hover:bg-surface-2/60",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring pointer-coarse:min-h-11 [&::-webkit-details-marker]:hidden",
  "[details[open]>&_svg:first-child]:rotate-90",
);

/** Tombol buka / tutup semua kelompok (aria-expanded mengikuti keadaan kelompoknya). */
export function TombolBukaSemua({ semua, onUbah, label }: { semua: boolean; onUbah: (buka: boolean) => void; label: string }) {
  return (
    <button type="button" aria-expanded={semua} onClick={() => onUbah(!semua)} className={TOMBOL_KECIL}>
      {semua ? <ChevronsDownUp className="size-3.5" aria-hidden /> : <ChevronsUpDown className="size-3.5" aria-hidden />}
      {semua ? "Tutup semua" : "Buka semua"}
      <span className="sr-only"> {label}</span>
    </button>
  );
}

/**
 * Daftar tindakan SIMRS (hanya baca) per tanggal + kolom Keterangan yang diisi
 * petugas. Pencarian & saringan hanya memengaruhi layar — cetakan selalu memuat
 * semua tindakan.
 */
export function BuktiTindakan({
  rows,
  keterangan,
  onKeterangan,
  onBanyak,
}: {
  rows: readonly TindakanBukti[];
  keterangan: Readonly<Record<string, string>>;
  /** Harus stabil (useCallback) — baris di-memo. */
  onKeterangan: (id: string, v: string) => void;
  /** Ubah banyak keterangan sekaligus (nilai "" = dihapus). */
  onBanyak: (ubah: Readonly<Record<string, string>>) => void;
}) {
  const terkunci = useTerkunci();
  const [cari, setCari] = useState("");
  const [ruang, setRuang] = useState("");
  const [tanpaPetugas, setTanpaPetugas] = useState(false);
  /** Buka/tutup yang dipilih petugas; kunci dipisah saat menyaring agar hasil cari selalu tampak terbuka. */
  const [buka, setBuka] = useState<Readonly<Record<string, boolean>>>({});
  const cariTunda = useDeferredValue(cari);

  const daftarRuang = useMemo(() => [...new Set(rows.map((r) => r.ruang))].filter(Boolean), [rows]);
  const nTanpaPetugas = useMemo(() => rows.filter((r) => !r.petugas).length, [rows]);
  const menyaring = cariTunda.trim() !== "" || ruang !== "" || tanpaPetugas;
  const tampil = useMemo(
    () => saringTindakan(rows, { cari: cariTunda, ruang, tanpaPetugas }, keterangan),
    [rows, cariTunda, ruang, tanpaPetugas, keterangan],
  );
  const kelompok = useMemo(() => perTanggal(tampil), [tampil]);

  const kunci = (ymd: string) => `${menyaring ? "cari" : "biasa"}:${ymd}`;
  const terbuka = (ymd: string, i: number) => buka[kunci(ymd)] ?? (menyaring || rows.length <= BARIS_BUKA_SEMUA || i === 0);
  const semuaTerbuka = kelompok.length > 0 && kelompok.every((g, i) => terbuka(g.ymd, i));
  const ubahSemua = (b: boolean) => setBuka((s) => ({ ...s, ...Object.fromEntries(kelompok.map((g) => [kunci(g.ymd), b])) }));
  const hapusSaringan = () => {
    setCari("");
    setRuang("");
    setTanpaPetugas(false);
  };

  return (
    <div className="space-y-3">
      <div role="search" aria-label="Cari tindakan" className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1 basis-56">
          <InputWithIcon
            type="search"
            icon={<Search className="size-4" aria-hidden />}
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari tindakan, petugas, atau keterangan"
            aria-label="Cari tindakan, petugas, atau keterangan"
            autoComplete="off"
            enterKeyHint="search"
            className={KONTROL}
          />
        </div>
        {daftarRuang.length > 1 && (
          <div className="min-w-0 basis-44 @max-md:basis-full">
            <Select value={ruang} onChange={(e) => setRuang(e.target.value)} aria-label="Saring menurut ruang" className={KONTROL}>
              <option value="">Semua ruang</option>
              {daftarRuang.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>
          </div>
        )}
        {nTanpaPetugas > 0 && (
          <button
            type="button"
            aria-pressed={tanpaPetugas}
            onClick={() => setTanpaPetugas((v) => !v)}
            className={cn(TOMBOL_KECIL, "h-10", tanpaPetugas && "border-warning bg-warning-soft text-fg hover:bg-warning-soft")}
          >
            <UserRoundX className="size-3.5" aria-hidden />
            Tanpa petugas ({nTanpaPetugas})
          </button>
        )}
      </div>

      {!terkunci && <IsiBanyak key={menyaring ? "cari" : "biasa"} tampil={tampil} keterangan={keterangan} onBanyak={onBanyak} />}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-xs tabular-nums text-fg-muted">
          {menyaring ? `${tampil.length} dari ${rows.length} tindakan` : `${rows.length} tindakan, ${kelompok.length} tanggal`}
        </p>
        {kelompok.length > 1 && <TombolBukaSemua semua={semuaTerbuka} onUbah={ubahSemua} label="tanggal" />}
      </div>

      {kelompok.length === 0 ? (
        <div className="rounded-[var(--radius-md)] border border-dashed border-border px-4 py-6 text-center text-sm text-fg-muted">
          <p>{rows.length === 0 ? "SIMRS belum mencatat tindakan untuk pendaftaran ini." : "Tidak ada tindakan yang cocok."}</p>
          {menyaring && (
            <button type="button" onClick={hapusSaringan} className={cn(TOMBOL_KECIL, "mt-3")}>
              Hapus pencarian & saringan
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {kelompok.map((g, i) => (
            <KelompokTanggal
              key={g.ymd}
              ymd={g.ymd}
              rows={g.rows}
              buka={terbuka(g.ymd, i)}
              onBuka={(b) => setBuka((s) => ({ ...s, [kunci(g.ymd)]: b }))}
              tampilRuang={daftarRuang.length > 1}
              keterangan={keterangan}
              onKeterangan={onKeterangan}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------- kelompok & baris */

function KelompokTanggal({
  ymd,
  rows,
  buka,
  onBuka,
  tampilRuang,
  keterangan,
  onKeterangan,
}: {
  ymd: string;
  rows: readonly TindakanBukti[];
  buka: boolean;
  onBuka: (b: boolean) => void;
  tampilRuang: boolean;
  keterangan: Readonly<Record<string, string>>;
  onKeterangan: (id: string, v: string) => void;
}) {
  const judul = hariTanggal(ymd) || "Tanpa tanggal";
  return (
    // onToggle juga terpicu saat peramban membuka kelompok sendiri (cari di halaman) → keadaan tetap selaras.
    <details
      open={buka}
      onToggle={(e) => {
        if (e.currentTarget.open !== buka) onBuka(e.currentTarget.open);
      }}
      className="rounded-[var(--radius-md)] border border-border bg-surface"
    >
      <summary className={RINGKAS_DETAILS}>
        <ChevronRight className="size-4 shrink-0 text-fg-subtle transition-transform motion-reduce:transition-none" aria-hidden />
        <span className="font-semibold">{judul}</span>
        <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] tabular-nums text-fg-muted">{rows.length} tindakan</span>
      </summary>
      {/* Wadah ≥ 42rem: tabel; lebih sempit: setiap baris menjadi kartu (kepala kolom tetap terbaca pembaca layar). */}
      <table className="w-full border-t border-border text-sm @max-2xl:block">
        <caption className="sr-only">Tindakan {judul}</caption>
        <thead className="bg-surface-2/60 text-xs text-fg-muted @max-2xl:sr-only">
          <tr>
            <th scope="col" className="w-16 px-3 py-2 text-left font-medium">
              Jam
            </th>
            <th scope="col" className="px-3 py-2 text-left font-medium">
              Tindakan
            </th>
            <th scope="col" className="w-[28%] px-3 py-2 text-left font-medium">
              Petugas
            </th>
            <th scope="col" className="w-[26%] px-3 py-2 text-left font-medium">
              Keterangan
            </th>
          </tr>
        </thead>
        <tbody className="@max-2xl:block">
          {rows.map((r) => (
            <Baris key={r.id} r={r} tampilRuang={tampilRuang} nilai={keteranganDari(keterangan, r.id)} onKeterangan={onKeterangan} />
          ))}
        </tbody>
      </table>
    </details>
  );
}

const Baris = memo(function Baris({
  r,
  tampilRuang,
  nilai,
  onKeterangan,
}: {
  r: TindakanBukti;
  tampilRuang: boolean;
  nilai: string;
  onKeterangan: (id: string, v: string) => void;
}) {
  const terkunci = useTerkunci();
  const { jam } = pisahWaktuBukti(r.waktu);
  return (
    <tr
      data-tindakan={r.id}
      className="border-t border-border align-top first:border-t-0 @max-2xl:grid @max-2xl:grid-cols-[3rem_minmax(0,1fr)] @max-2xl:gap-x-2 @max-2xl:gap-y-1 @max-2xl:px-3 @max-2xl:py-3"
    >
      <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-fg-muted @max-2xl:p-0">{jam || "—"}</td>
      <th scope="row" className="px-3 py-2.5 text-left font-medium text-fg [overflow-wrap:anywhere] @max-2xl:p-0">
        {r.nama}
        {tampilRuang && r.ruang && <span className="mt-0.5 block text-xs font-normal text-fg-muted">{r.ruang}</span>}
      </th>
      <td className="px-3 py-2.5 text-fg-muted [overflow-wrap:anywhere] @max-2xl:col-start-2 @max-2xl:p-0 @max-2xl:text-xs">
        {r.petugas || (
          <span className="inline-flex items-center gap-1 text-xs text-fg">
            <UserRoundX className="size-3.5 text-warning" aria-hidden />
            Belum ada petugas di SIMRS
          </span>
        )}
      </td>
      <td className="px-3 py-1.5 @max-2xl:col-start-2 @max-2xl:p-0 @max-2xl:pt-1">
        {terkunci ? (
          <span className="block py-1 text-fg-muted [overflow-wrap:anywhere]">{nilai || <span className="@max-2xl:hidden">—</span>}</span>
        ) : (
          <Input
            value={nilai}
            maxLength={MAKS_KETERANGAN}
            onChange={(e) => onKeterangan(r.id, e.target.value)}
            aria-label={`Keterangan ${r.nama}, pukul ${jam || "—"}`}
            placeholder="Keterangan (opsional)"
            autoComplete="off"
            enterKeyHint="next"
            className="h-9 pointer-coarse:h-11 pointer-coarse:text-base"
          />
        )}
      </td>
    </tr>
  );
});

/* -------------------------------------------------------------- isi sekaligus */

/** Isi keterangan yang sama ke semua baris tampil yang masih kosong (isi petugas tak pernah ditimpa) + urungkan. */
function IsiBanyak({
  tampil,
  keterangan,
  onBanyak,
}: {
  tampil: readonly TindakanBukti[];
  keterangan: Readonly<Record<string, string>>;
  onBanyak: (ubah: Readonly<Record<string, string>>) => void;
}) {
  const id = useId();
  const [teks, setTeks] = useState("");
  const [terakhir, setTerakhir] = useState<{ ids: string[]; nilai: string } | null>(null);
  const kosong = tampil.filter((t) => !keteranganDari(keterangan, t.id).trim());
  const nilai = teks.trim();

  function isi() {
    if (!nilai || kosong.length === 0) return;
    const ids = kosong.map((t) => t.id);
    onBanyak(Object.fromEntries(ids.map((x) => [x, nilai])));
    setTerakhir({ ids, nilai });
    setTeks("");
  }
  function urungkan() {
    if (!terakhir) return;
    // Baris yang sudah diubah lagi sesudahnya dibiarkan.
    onBanyak(Object.fromEntries(terakhir.ids.filter((x) => keteranganDari(keterangan, x) === terakhir.nilai).map((x) => [x, ""])));
    setTerakhir(null);
  }

  return (
    <div className="rounded-[var(--radius-md)] bg-surface-2/50 px-3 py-2.5">
      <label htmlFor={`${id}-teks`} className="mb-1.5 block text-xs font-medium text-fg-muted">
        Isi keterangan yang sama untuk semua baris tampil yang masih kosong
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          id={`${id}-teks`}
          value={teks}
          maxLength={MAKS_KETERANGAN}
          onChange={(e) => setTeks(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              isi();
            }
          }}
          placeholder="Teks keterangan"
          autoComplete="off"
          enterKeyHint="done"
          className={cn(KONTROL, "min-w-0 flex-1 basis-48")}
        />
        <Button type="button" variant="secondary" icon={<ListPlus className="size-4" aria-hidden />} onClick={isi} disabled={!nilai || kosong.length === 0}>
          Isi {kosong.length} baris
        </Button>
      </div>
      <div role="status" className="text-xs text-fg-muted">
        {terakhir && (
          <p className="mt-2 flex flex-wrap items-center gap-2">
            {terakhir.ids.length} baris diisi “{terakhir.nilai}”.
            <button type="button" onClick={urungkan} className={TOMBOL_KECIL}>
              <Undo2 className="size-3.5" aria-hidden />
              Urungkan
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
