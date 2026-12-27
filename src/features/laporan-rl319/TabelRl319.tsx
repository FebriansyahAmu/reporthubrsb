"use client";

import type { ReactNode } from "react";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/shadcn/table";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { KODE_TOTAL, KOLOM_RL319 } from "@/server/modules/rl319/rl319.constants";
import { labelBulan } from "@/server/modules/rl319/rl319.dokumen";
import { adaNilai, susunFormulir } from "@/server/modules/rl319/rl319.hitung";
import type { NilaiRl319, Rl319Result } from "@/server/modules/rl319/rl319.types";

const LEKAT = "sticky left-0 z-1 bg-card border-r";
const GRUP = [...new Set(KOLOM_RL319.map((k) => k.grup))].map((nama) => ({ nama, n: KOLOM_RL319.filter((k) => k.grup === nama).length }));
/** Garis pemisah di kolom pertama grup Rawat Jalan. */
const awalGrup = (i: number) => i > 0 && KOLOM_RL319[i].grup !== KOLOM_RL319[i - 1].grup;

function Angka({ nilai, tebal }: { nilai: NilaiRl319; tebal?: boolean }) {
  return KOLOM_RL319.map((k, i) => (
    <TableCell
      key={k.ambil}
      data-kolom={k.ambil}
      className={cn("text-right tabular-nums", awalGrup(i) && "border-l", tebal ? "font-semibold" : nilai[k.ambil] === 0 && "text-muted-foreground")}
    >
      {formatNumber(nilai[k.ambil])}
    </TableCell>
  ));
}

/** Kerangka bersama: kolom pertama lekat, enam kolom formulir, baris TOTAL. Lebar berlebih digulir di dalam tabel. */
function Kerangka({ pertama, total, idJudul, children }: { pertama: string; total: NilaiRl319; idJudul: string; children: ReactNode }) {
  return (
    <div
      role="region"
      aria-labelledby={idJudul}
      tabIndex={0}
      className="overflow-x-auto outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset [&>[data-slot=table-container]]:w-max [&>[data-slot=table-container]]:min-w-full [&>[data-slot=table-container]]:overflow-visible [&_tr>*:last-child]:pr-4"
    >
      <Table>
        <TableHeader>
          <TableRow className="border-b-0 hover:bg-transparent">
            <TableHead scope="col" rowSpan={2} className={cn(LEKAT, "min-w-36 border-b pl-4 align-bottom sm:min-w-64")}>
              {pertama}
            </TableHead>
            {GRUP.map((g, i) => (
              <TableHead key={g.nama} scope="colgroup" colSpan={g.n} className={cn("h-8 text-center text-xs font-medium text-muted-foreground", i > 0 && "border-l")}>
                {g.nama}
              </TableHead>
            ))}
          </TableRow>
          <TableRow className="hover:bg-transparent">
            {KOLOM_RL319.map((k, i) => (
              <TableHead key={k.ambil} scope="col" className={cn("h-9 min-w-24 text-right", awalGrup(i) && "border-l")}>
                <abbr title={k.header} className="no-underline">
                  {k.pendek}
                </abbr>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        {children}
        <TableFooter>
          <TableRow data-baris={KODE_TOTAL} className="bg-muted hover:bg-muted">
            <TableHead scope="row" className={cn(LEKAT, "bg-muted pl-4 font-semibold")}>
              TOTAL
            </TableHead>
            <Angka nilai={total} tebal />
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  );
}

const SEL_BARIS = cn(LEKAT, "h-auto max-w-44 py-2 pl-4 whitespace-normal sm:max-w-96");

/** Formulir juknis: sembilan baris isian, dua baris judul (Asuransi, Gratis), dan TOTAL. */
export function TabelFormulir({ result, idJudul }: { result: Rl319Result; idJudul: string }) {
  return (
    <Kerangka pertama="Cara pembayaran" total={result.total} idJudul={idJudul}>
      <TableBody>
        {susunFormulir(result.baris).map((b) => {
          const anak = b.kode.includes(".");
          return b.jenis === "kepala" ? (
            <TableRow key={b.kode} data-baris={b.kode} className="hover:bg-transparent">
              <TableHead scope="row" className={cn(SEL_BARIS, "font-medium")}>
                <span className="inline-block w-8 font-normal text-muted-foreground tabular-nums">{b.kode}</span>
                {b.nama}
              </TableHead>
              <TableCell colSpan={2} />
              <TableCell colSpan={4} className="border-l" />
            </TableRow>
          ) : (
            <TableRow key={b.kode} data-baris={b.kode} className="hover:bg-transparent">
              <TableHead scope="row" className={cn(SEL_BARIS, "font-normal", anak && "sm:pl-8")}>
                <span className="flex">
                  <span className="w-8 shrink-0 text-muted-foreground tabular-nums">{b.kode}</span>
                  <span className={cn("min-w-0", adaNilai(b.nilai) && "font-medium")}>
                    {b.nama}
                    {b.sumber.length > 0 && <span className="block text-xs font-normal text-muted-foreground">SIMGOS: {b.sumber.join(", ")}</span>}
                  </span>
                </span>
              </TableHead>
              <Angka nilai={b.nilai} />
            </TableRow>
          );
        })}
      </TableBody>
    </Kerangka>
  );
}

/** Asal angka per ruang rawat inap, poliklinik, IGD, dan penunjang. */
export function TabelUnit({ result, idJudul }: { result: Rl319Result; idJudul: string }) {
  const layanan = (["Rawat Inap", "Rawat Jalan"] as const).map((l) => ({ l, isi: result.unit.filter((u) => u.layanan === l) })).filter((g) => g.isi.length > 0);
  return (
    <Kerangka pertama="Unit" total={result.total} idJudul={idJudul}>
      {layanan.map((g) => (
        <TableBody key={g.l} className="border-b">
          <TableRow className="hover:bg-transparent">
            <TableHead scope="rowgroup" className={cn(LEKAT, "h-9 pl-4 font-medium text-muted-foreground")}>
              {g.l}
            </TableHead>
            <TableCell colSpan={2} />
            <TableCell colSpan={4} className="border-l" />
          </TableRow>
          {g.isi.map((u) => (
            <TableRow key={u.id} data-unit={u.id} className="hover:bg-transparent">
              <TableHead scope="row" className={cn(SEL_BARIS, "font-normal")}>
                {u.nama}
              </TableHead>
              <Angka nilai={u.nilai} />
            </TableRow>
          ))}
        </TableBody>
      ))}
    </Kerangka>
  );
}

export function TabelBulanan({ result, idJudul }: { result: Rl319Result; idJudul: string }) {
  return (
    <Kerangka pertama="Bulan" total={result.total} idJudul={idJudul}>
      <TableBody>
        {result.perBulan.map((b) => (
          <TableRow key={b.bulan} data-bulan={b.bulan} className="hover:bg-transparent">
            <TableHead scope="row" className={cn(SEL_BARIS, "font-normal")}>
              {labelBulan(b.bulan)}
            </TableHead>
            <Angka nilai={b.nilai} />
          </TableRow>
        ))}
      </TableBody>
    </Kerangka>
  );
}
