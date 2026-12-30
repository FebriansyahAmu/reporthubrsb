import type { ReactNode } from "react";
import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shadcn/table";
import { cn } from "@/lib/cn";
import { BELUM_DITEMPATKAN, type RingkasanKredensial } from "@/server/modules/komite-keperawatan/komkep.aturan";
import type { BarisKomposisi } from "@/server/modules/komite-keperawatan/komkep.dasbor";
import { TANPA_UNIT, type SaringTenaga } from "../daftar/saring";
import { persen } from "../tampilan";
import { Batang } from "./Batang";

/** Potongan yang dipakai dashboard dan laporan tahunan. */

/** Saringan → alamat daftar tenaga; null = pembacanya tidak boleh membukanya. */
export type Ke = (s: Partial<SaringTenaga>) => string | null;

/** Label yang membuka daftar tersaring; teks biasa bila tidak boleh atau isinya nol. */
export function KeDaftar({ href, children, className }: { href: string | null; children: ReactNode; className?: string }) {
  if (!href) return children;
  return (
    <Link
      href={href}
      prefetch={false}
      className={cn(
        "rounded-sm underline decoration-border-strong underline-offset-4 outline-none hover:text-primary hover:decoration-current focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      {children}
    </Link>
  );
}

/** Orang dengan SIP berlaku dibanding yang bertugas, per kelompok unit. */
export function TabelKepatuhan({ kelompok, ke, judul }: { kelompok: RingkasanKredensial["kelompok"]; ke: Ke; /** ID judulnya. */ judul: string }) {
  return (
    <Table aria-labelledby={judul}>
      <TableHeader>
        <TableRow>
          <TableHead scope="col" className="pl-0">Unit</TableHead>
          <TableHead scope="col" className="text-right">SIP berlaku</TableHead>
          <TableHead scope="col" className="w-2/5 pr-0">Kepatuhan</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {kelompok.map((k) => (
          <TableRow key={k.nama} data-kelompok={k.nama}>
            <TableHead scope="row" className="pl-0 font-medium whitespace-normal">
              <KeDaftar href={ke({ unit: k.nama === BELUM_DITEMPATKAN ? TANPA_UNIT : k.nama })}>{k.nama}</KeDaftar>
            </TableHead>
            <TableCell className="text-right tabular-nums">
              {k.sipBerlaku} / {k.bertugas}
            </TableCell>
            <TableCell className="pr-0">
              <div className="flex items-center gap-2">
                <Batang
                  nilai={k.sipBerlaku}
                  maks={k.bertugas}
                  tebal="h-1.5"
                  className="flex-1"
                  warna={k.sipBerlaku === k.bertugas ? "bg-success" : k.pelayanan ? "bg-danger" : "bg-warning"}
                />
                <span className="w-12 shrink-0 text-right tabular-nums">{persen(k.sipBerlaku, k.bertugas)}</span>
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export type GrupKomposisi = { judul: string; baris: BarisKomposisi[]; href?: (kode: string) => string | null };

/** Susunan tenaga menurut satu ciri: jumlah dan bagiannya dari `total`. `lebar` = memakai dua kolom bila kartunya lebar. */
export function DaftarKomposisi({ grup: g, total, lebar }: { grup: GrupKomposisi; total: number; lebar?: boolean }) {
  const maks = Math.max(...g.baris.map((b) => b.n));
  return (
    <section aria-labelledby={`komposisi-${g.judul}`} data-komposisi={g.judul} className={cn(lebar && "@4xl:col-span-2")}>
      <h3 id={`komposisi-${g.judul}`} className="mb-2 text-sm font-medium">
        {g.judul}
      </h3>
      <ul className={cn("space-y-2 text-sm", lebar && "@4xl:columns-2 @4xl:gap-x-8")}>
        {g.baris.map((b) => (
          <li key={b.kode} className="break-inside-avoid">
            <div className="mb-1 flex items-baseline justify-between gap-2">
              <KeDaftar href={g.href?.(b.kode) ?? null}>{b.label}</KeDaftar>
              <span className="font-semibold tabular-nums">
                {b.n}
                <span className="ml-1.5 text-xs font-normal text-muted-foreground">{persen(b.n, total)}</span>
              </span>
            </div>
            <Batang nilai={b.n} maks={maks} tebal="h-1.5" />
          </li>
        ))}
      </ul>
    </section>
  );
}
