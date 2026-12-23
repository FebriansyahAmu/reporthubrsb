"use client";

import type { ReactNode } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/shadcn/table";
import { cn } from "@/lib/cn";
import {
  daftarIndikator,
  KODE_RATA,
  LABEL_SUMBER_TT,
  nilaiTerhadapIdeal,
  type InfoIndikator,
} from "@/server/modules/indikator-ranap/indikator.constants";
import type { Dasar, IndikatorResult, NilaiIndikator } from "@/server/modules/indikator-ranap/indikator.types";
import { angka1, labelKunci, nilai2 } from "./format";

/** Bungkus tabel lebar: bisa digulir mendatar dengan keyboard, kolom pertama tetap terlihat. */
function Gulir({ idJudul, children }: { idJudul: string; children: ReactNode }) {
  return (
    <div
      role="region"
      aria-labelledby={idJudul}
      tabIndex={0}
      className="overflow-x-auto outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset [&>[data-slot=table-container]]:w-max [&>[data-slot=table-container]]:min-w-full [&>[data-slot=table-container]]:overflow-visible [&_tr>*:last-child]:pr-4"
    >
      {children}
    </div>
  );
}

const LEKAT = "sticky left-0 z-1 bg-card border-r";

const TEKS_POSISI = { rendah: "di bawah rentang ideal", tinggi: "di atas rentang ideal" } as const;

/** Nilai + panah bila di luar rentang ideal (bentuk panah dan teks, bukan warna saja). */
function Nilai({ info, n, tebal }: { info: InfoIndikator; n: number | null; tebal?: boolean }) {
  const posisi = n == null ? "ideal" : nilaiTerhadapIdeal(info, n);
  const Panah = posisi === "rendah" ? ArrowDown : ArrowUp;
  return (
    <TableCell className={cn("text-right tabular-nums", tebal && "font-semibold", n == null && "font-normal text-muted-foreground")}>
      <span className="relative" title={posisi === "ideal" ? undefined : `${info.singkatan} ${TEKS_POSISI[posisi]} (${info.teksIdeal})`}>
        {posisi !== "ideal" && (
          <>
            <Panah className="absolute top-1/2 right-full mr-1 size-3 -translate-y-1/2 text-warning-ink" aria-hidden />
            <span className="sr-only">{TEKS_POSISI[posisi]}:</span>
          </>
        )}
        {n == null ? (
          <>
            <span aria-hidden>–</span>
            <span className="sr-only">tidak bisa dihitung</span>
          </>
        ) : (
          nilai2(n)
        )}
      </span>
    </TableCell>
  );
}

function KepalaIndikator({ info, singkatan, denganIdeal }: { info: InfoIndikator; singkatan?: string; denganIdeal?: boolean }) {
  return (
    <TableHead scope="col" className={cn("text-right align-top", denganIdeal ? "h-auto min-w-20 py-2" : "min-w-18")}>
      <abbr title={info.nama} className="no-underline">
        {singkatan ?? info.singkatan}
      </abbr>
      {denganIdeal && (
        <span className="block text-xs font-normal text-muted-foreground" title={`Nilai ideal ${info.teksIdeal}`}>
          {info.idealRingkas}
        </span>
      )}
    </TableHead>
  );
}

export function KeteranganPanah() {
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-4 py-2.5 text-xs text-muted-foreground">
      <span className="inline-flex items-center gap-1">
        <ArrowDown className="size-3 text-warning-ink" aria-hidden /> di bawah rentang ideal
      </span>
      <span className="inline-flex items-center gap-1">
        <ArrowUp className="size-3 text-warning-ink" aria-hidden /> di atas rentang ideal
      </span>
      <span>– tidak bisa dihitung (tidak ada pasien keluar atau tempat tidur)</span>
    </p>
  );
}

/** Formulir RL 3.1: lima kelompok ruang + baris 77 rata-rata. */
export function FormulirRl31({ r, idJudul }: { r: IndikatorResult; idJudul: string }) {
  const info = daftarIndikator(r.satuan);
  return (
    <Gulir idJudul={idJudul}>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead scope="col" className={cn(LEKAT, "h-auto min-w-36 py-2 pl-4 align-top")}>
              Kelompok ruang
              <span className="block text-xs font-normal text-muted-foreground">Nilai ideal</span>
            </TableHead>
            {info.map((i) => (
              <KepalaIndikator key={i.key} info={i} denganIdeal />
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {r.kelompok.map((k) => (
            <TableRow key={k.id} data-baris={k.kode} className="hover:bg-transparent">
              <TableHead scope="row" className={cn(LEKAT, "pl-4 whitespace-normal")}>
                <span className="mr-2 font-normal text-muted-foreground tabular-nums">{k.kode}</span>
                {k.nama}
              </TableHead>
              {info.map((i) => (
                <Nilai key={i.key} info={i} n={k.nilai[i.key]} />
              ))}
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow data-baris={KODE_RATA} className="bg-muted hover:bg-muted">
            <TableHead scope="row" className={cn(LEKAT, "bg-muted pl-4 font-semibold")}>
              <span className="mr-2 font-normal text-muted-foreground tabular-nums">{KODE_RATA}</span>
              Rata-rata
            </TableHead>
            {info.map((i) => (
              <Nilai key={i.key} info={i} n={r.rataRata[i.key]} tebal />
            ))}
          </TableRow>
          <TableRow data-uji="seluruh-rs" className="bg-card font-normal hover:bg-card">
            <TableHead scope="row" className={cn(LEKAT, "h-auto py-2 pl-4 font-normal whitespace-normal")}>
              Seluruh rumah sakit
              <span className="block max-w-28 text-xs text-muted-foreground sm:max-w-none">Pembanding, bukan isian formulir</span>
            </TableHead>
            {info.map((i) => (
              <Nilai key={i.key} info={i} n={r.total.nilai[i.key]} />
            ))}
          </TableRow>
        </TableFooter>
      </Table>
    </Gulir>
  );
}

/** Formulir RL 1.2: tahun terpilih + dua tahun sebelumnya (atau satu bulan bila memantau). */
export function FormulirRl12({ r, idJudul }: { r: IndikatorResult; idJudul: string }) {
  const info = daftarIndikator(r.satuan);
  return (
    <Gulir idJudul={idJudul}>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead scope="col" className={cn(LEKAT, "h-auto min-w-24 py-2 pl-4 align-top")}>
              {r.satuan === "tahun" ? "Tahun" : "Bulan"}
              <span className="block text-xs font-normal text-muted-foreground">Nilai ideal</span>
            </TableHead>
            {info.map((i) => (
              <KepalaIndikator key={i.key} info={i} singkatan={i.key === "alos" ? "LOS" : undefined} denganIdeal />
            ))}
            <TableHead scope="col" className="h-auto min-w-32 py-2 text-right align-top whitespace-normal">
              Kunjungan per hari
              <span className="block text-xs font-normal text-muted-foreground">Rawat jalan + IGD</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {r.formulirRl12.map((t, i) => (
            <TableRow key={t.kunci} data-baris={t.kunci} className="hover:bg-transparent">
              <TableHead scope="row" className={cn(LEKAT, "pl-4 whitespace-normal tabular-nums", i > 0 && "font-normal")}>
                {labelKunci(t.kunci)}
              </TableHead>
              {info.map((k) => (
                <Nilai key={k.key} info={k} n={t.nilai[k.key]} tebal={i === 0} />
              ))}
              <TableCell className={cn("text-right tabular-nums", i === 0 && "font-semibold")}>{nilai2(t.kunjunganPerHari)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Gulir>
  );
}

const KOLOM_DASAR: { label: string; judul: string; isi: (d: Dasar) => number }[] = [
  { label: "TT", judul: "Tempat tidur", isi: (d) => d.tempatTidur },
  { label: "Hari rawat", judul: "Hari perawatan", isi: (d) => d.hariPerawatan },
  { label: "Lama rawat", judul: "Lama dirawat pasien yang keluar", isi: (d) => d.lamaDirawat },
  { label: "Keluar", judul: "Pasien keluar hidup dan mati", isi: (d) => d.keluar },
  { label: "Mati", judul: "Pasien keluar mati", isi: (d) => d.mati },
  { label: "≥48 jam", judul: "Meninggal 48 jam atau lebih sejak masuk", isi: (d) => d.matiLebih48 },
  { label: "Pindah", judul: "Pindah ke ruang lain, tidak dihitung keluar", isi: (d) => d.dipindahkan },
];

function KepalaDasar({ pertama, info, kunjungan }: { pertama: string; info: InfoIndikator[]; kunjungan?: boolean }) {
  return (
    <TableHeader>
      <TableRow className="hover:bg-transparent">
        <TableHead scope="col" className={cn(LEKAT, "min-w-36 pl-4")}>
          {pertama}
        </TableHead>
        {KOLOM_DASAR.map((k) => (
          <TableHead key={k.label} scope="col" className="text-right">
            <abbr title={k.judul} className="no-underline">
              {k.label}
            </abbr>
          </TableHead>
        ))}
        {info.map((i, n) => (
          <TableHead key={i.key} scope="col" className={cn("min-w-18 text-right", n === 0 && "border-l")}>
            <abbr title={i.nama} className="no-underline">
              {i.singkatan}
            </abbr>
          </TableHead>
        ))}
        {kunjungan && (
          <TableHead scope="col" className="text-right">
            Kunjungan/hari
          </TableHead>
        )}
      </TableRow>
    </TableHeader>
  );
}

function SelDasar({ dasar, nilai, kunjungan, kuat }: { dasar: Dasar; nilai: NilaiIndikator; kunjungan?: number | null; kuat?: boolean }) {
  return (
    <>
      {KOLOM_DASAR.map((k) => (
        <TableCell key={k.label} className={cn("text-right tabular-nums", kuat ? "font-semibold" : k.isi(dasar) === 0 && "text-muted-foreground")}>
          {angka1(k.isi(dasar))}
        </TableCell>
      ))}
      {(["bor", "alos", "bto", "toi", "ndr", "gdr"] as const).map((k, n) => (
        <TableCell key={k} className={cn("text-right tabular-nums", n === 0 && "border-l", nilai[k] == null ? "text-muted-foreground" : kuat && "font-semibold")}>
          {nilai2(nilai[k])}
        </TableCell>
      ))}
      {kunjungan !== undefined && <TableCell className={cn("text-right tabular-nums", kuat && "font-semibold")}>{nilai2(kunjungan)}</TableCell>}
    </>
  );
}

/** Angka pembentuk indikator per ruang, dikelompokkan menurut baris formulir RL 3.1. */
export function TabelRuangan({ r, idJudul }: { r: IndikatorResult; idJudul: string }) {
  const info = daftarIndikator(r.satuan);
  const grup = r.kelompok.map((k) => ({ ...k, isi: r.ruangan.filter((x) => x.kelompok === k.id) })).filter((g) => g.isi.length > 0);
  return (
    <Gulir idJudul={idJudul}>
      <Table>
        <KepalaDasar pertama="Ruang" info={info} />
        {grup.map((g) => (
          <TableBody key={g.id} className="border-b">
            <TableRow className="bg-muted hover:bg-muted">
              <TableHead scope="rowgroup" className={cn(LEKAT, "bg-muted pl-4 font-semibold whitespace-normal")}>
                {g.nama}
              </TableHead>
              <SelDasar dasar={g.dasar} nilai={g.nilai} kuat />
            </TableRow>
            {g.isi.map((x) => (
              <TableRow key={x.id} data-ruang={x.id} className="hover:bg-transparent">
                <TableHead scope="row" className={cn(LEKAT, "h-auto max-w-56 py-1.5 pl-4 font-normal whitespace-normal")}>
                  {x.nama}
                  {!x.aktif && <span className="text-muted-foreground"> (nonaktif)</span>}
                  <span className="block text-xs text-muted-foreground">TT: {LABEL_SUMBER_TT[x.sumberTt].toLowerCase().replace("simgos", "SIMGOS")}</span>
                </TableHead>
                <SelDasar dasar={x.dasar} nilai={x.nilai} />
              </TableRow>
            ))}
          </TableBody>
        ))}
        <TableFooter>
          <TableRow className="bg-muted hover:bg-muted">
            <TableHead scope="row" className={cn(LEKAT, "bg-muted pl-4 font-semibold whitespace-normal")}>
              Seluruh rumah sakit
            </TableHead>
            <SelDasar dasar={r.total.dasar} nilai={r.total.nilai} kuat />
          </TableRow>
        </TableFooter>
      </Table>
    </Gulir>
  );
}

/** Seluruh rumah sakit per bulan pada tahun terpilih; juga versi tabel dari grafik tren. */
export function TabelBulanan({ r, idJudul }: { r: IndikatorResult; idJudul: string }) {
  const rl12 = r.jenis === "rl12";
  return (
    <Gulir idJudul={idJudul}>
      <Table>
        <KepalaDasar pertama="Bulan" info={daftarIndikator("bulan")} kunjungan={rl12} />
        <TableBody>
          {r.tren.map((t) => (
            <TableRow key={t.kunci} data-bulan={t.kunci} className="hover:bg-transparent">
              <TableHead scope="row" className={cn(LEKAT, "pl-4 font-normal")}>
                {labelKunci(t.kunci)}
              </TableHead>
              <SelDasar dasar={t.dasar} nilai={t.nilai} kunjungan={rl12 ? t.kunjunganPerHari : undefined} />
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Gulir>
  );
}
