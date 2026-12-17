"use client";

import { Fragment, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/shadcn/table";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { MONTHS_ID } from "@/server/modules/rl41/rl41.constants";
import { BUTIR_BY_ID, KODE_TOTAL } from "@/server/modules/rl311/rl311.constants";
import type { BarisRl311, Rl311Result, SumberRl311 } from "@/server/modules/rl311/rl311.types";

const labelBulan = (m: string) => `${MONTHS_ID[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;

/** Asal angka satu baris, dibaca orang. */
export function teksAsal(b: BarisRl311): string {
  if (b.jumlah === 0) return b.id === 6 || b.id === 7 || b.id === 16 ? "Dari diagnosa kunjungan" : "Dari tindakan";
  const bagian = [
    b.dariTindakan > 0 && `${formatNumber(b.dariTindakan)} tindakan`,
    b.dariDiagnosa > 0 && `${formatNumber(b.dariDiagnosa)} kunjungan berdiagnosa`,
  ].filter(Boolean);
  return bagian.join(" + ");
}

/** Formulir 16 jenis kegiatan + TOTAL. Baris berisi bisa dibuka untuk melihat asal angka dan sebarannya per bulan. */
export function TabelFormulir({ result, idJudul }: { result: Rl311Result; idJudul: string }) {
  const [buka, setBuka] = useState<ReadonlySet<number>>(new Set());
  const maks = Math.max(1, ...result.baris.map((b) => b.jumlah));
  const alih = (id: number) =>
    setBuka((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <div role="region" aria-labelledby={idJudul} className="@container">
      <Table className="table-fixed">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-10 text-center @md:w-12">No</TableHead>
            <TableHead>Jenis kegiatan</TableHead>
            <TableHead className="w-15 text-right @md:w-24">Jumlah</TableHead>
            {/* Lebar 0 di layar sempit, bukan display:none: baris rincian (colSpan 4) tetap selebar tabel. */}
            <TableHead className="w-0 p-0 @xl:w-[32%] @xl:px-2">
              <span className="sr-only">Perbandingan jumlah</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {result.baris.map((b) => {
            const terbuka = buka.has(b.id);
            const idRinci = `${idJudul}-rinci-${b.id}`;
            return (
              <Fragment key={b.id}>
                <TableRow data-baris={b.kode} className={cn(b.jumlah === 0 && "text-muted-foreground", terbuka && "bg-muted/50")}>
                  <TableCell className="text-center tabular-nums">{b.kode}</TableCell>
                  <TableCell className="py-1.5 whitespace-normal">
                    {b.jumlah > 0 ? (
                      <button
                        type="button"
                        aria-expanded={terbuka}
                        aria-controls={idRinci}
                        onClick={() => alih(b.id)}
                        className="group/rinci -mx-2 flex w-[calc(100%+1rem)] items-center gap-2 rounded-md px-2 py-1 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:min-h-11"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="font-medium text-foreground">{b.nama}</span>
                          <span className="block text-xs text-muted-foreground">{teksAsal(b)}</span>
                        </span>
                        <ChevronDown
                          className="size-4 shrink-0 text-muted-foreground transition-transform group-aria-expanded/rinci:rotate-180 motion-reduce:transition-none"
                          aria-hidden
                        />
                      </button>
                    ) : (
                      <span className="block py-1">
                        {b.nama}
                        <span className="block text-xs">{teksAsal(b)}</span>
                      </span>
                    )}
                  </TableCell>
                  <TableCell className={cn("text-right text-base tabular-nums", b.jumlah > 0 && "font-semibold")}>
                    {b.jumlah > 0 ? formatNumber(b.jumlah) : "0"}
                  </TableCell>
                  <TableCell className="p-0 @xl:p-2" aria-hidden>
                    {b.jumlah > 0 && <div className="hidden h-2 rounded-r bg-primary @xl:block" style={{ width: `${(b.jumlah / maks) * 100}%` }} />}
                  </TableCell>
                </TableRow>
                {terbuka && (
                  <TableRow id={idRinci} className="bg-muted/50 hover:bg-muted/50">
                    <TableCell colSpan={4} className="px-3 pt-0 pb-3 whitespace-normal">
                      <Rincian b={b} bulan={result.bulan} />
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            );
          })}
        </TableBody>
        <TableFooter>
          <TableRow className="hover:bg-transparent">
            <TableCell className="text-center tabular-nums">{KODE_TOTAL}</TableCell>
            <TableCell className="font-semibold">TOTAL</TableCell>
            <TableCell className="text-right text-base font-semibold tabular-nums">{formatNumber(result.total)}</TableCell>
            <TableCell className="p-0 @xl:p-2" />
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  );
}

function Rincian({ b, bulan }: { b: BarisRl311; bulan: string[] }) {
  return (
    <div className="grid gap-4 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]">
      <div className="min-w-0">
        <p className="mb-1.5 text-xs font-medium text-muted-foreground">Asal angka</p>
        <ul className="divide-y rounded-lg border bg-background">
          {b.sumber.map((s) => (
            <li key={`${s.sumber}:${s.kode}`} className="flex items-center gap-3 px-3 py-2">
              <Badge variant={s.sumber === "tindakan" ? "secondary" : "outline"}>{s.sumber === "tindakan" ? "Tindakan" : "Diagnosa"}</Badge>
              <span className="min-w-0 flex-1">
                <span className="block wrap-anywhere">{s.nama}</span>
                <span className="block text-xs text-muted-foreground tabular-nums">
                  {s.sumber === "tindakan" ? `Tindakan SIMGOS ${s.kode}` : `ICD-10 ${s.kode}, dihitung per kunjungan`}
                </span>
              </span>
              <span className="font-semibold tabular-nums">{formatNumber(s.n)}</span>
            </li>
          ))}
        </ul>
      </div>
      {bulan.length > 1 && <BulanMini nilai={b.perBulan} bulan={bulan} nama={b.nama} />}
    </div>
  );
}

/** Kolom kecil per bulan: satu warna, angka di tooltip dan di daftar untuk pembaca layar. */
function BulanMini({ nilai, bulan, nama }: { nilai: number[]; bulan: string[]; nama: string }) {
  const maks = Math.max(1, ...nilai);
  const puncak = nilai.indexOf(Math.max(...nilai));
  return (
    <figure className="min-w-0">
      <figcaption className="mb-1.5 flex items-baseline justify-between gap-2 text-xs text-muted-foreground">
        <span className="font-medium">Per bulan</span>
        <span>
          Terbanyak {labelBulan(bulan[puncak])}: <span className="font-semibold text-foreground tabular-nums">{formatNumber(nilai[puncak])}</span>
        </span>
      </figcaption>
      <div className="rounded-lg border bg-background px-2 pt-2 pb-1" aria-hidden>
        <div className="flex h-16 items-end gap-0.5">
          {nilai.map((n, i) => (
            <div key={bulan[i]} title={`${labelBulan(bulan[i])}: ${formatNumber(n)}`} className="flex h-full flex-1 items-end rounded-sm hover:bg-muted">
              <div
                className={cn("mx-auto w-full max-w-4 rounded-t-[4px]", n > 0 ? "bg-primary" : "h-px bg-border")}
                style={n > 0 ? { height: `${(n / maks) * 100}%` } : undefined}
              />
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-0.5 text-center text-[10px] text-muted-foreground">
          {bulan.map((m) => (
            <span key={m} className="flex-1">
              {MONTHS_ID[Number(m.slice(5, 7)) - 1].charAt(0)}
            </span>
          ))}
        </div>
      </div>
      <ul className="sr-only">
        {bulan.map((m, i) => (
          <li key={m}>
            {nama}, {labelBulan(m)}: {nilai[i]}
          </li>
        ))}
      </ul>
    </figure>
  );
}

const STATUS: Record<SumberRl311["status"], { label: string; varian: "secondary" | "outline" | "warning" } | null> = {
  terpetakan: { label: "Diatur petugas", varian: "secondary" },
  bawaan: null,
  dikecualikan: { label: "Dikecualikan", varian: "outline" },
  belum: { label: "Belum dipetakan", varian: "warning" },
};

function Keterangan({ s }: { s: SumberRl311 }) {
  const teks = [
    s.gugur > 0 && `${formatNumber(s.gugur)} kunjungan ditangani dengan bedah mulut, tidak dihitung lagi`,
    s.luar > 0 && `${formatNumber(s.luar)} dicatat di ruang lain, tidak dihitung`,
  ].filter(Boolean);
  return teks.length > 0 ? <span className="block text-xs text-warning-ink">{teks.join("; ")}</span> : null;
}

/** Tindakan dan diagnosa yang dipakai pada periode, dan baris RL 3.11 tujuannya. */
export function TabelSumber({ result, idJudul }: { result: Rl311Result; idJudul: string }) {
  const grup = [
    { judul: "Tindakan", satuan: "tindakan", isi: result.tindakan.filter((t) => t.n > 0 || t.luar > 0) },
    { judul: "Diagnosa kunjungan", satuan: "kunjungan", isi: result.diagnosa },
  ];
  return (
    <div role="region" aria-labelledby={idJudul} className="divide-y">
      {grup.map((g) => (
        <section key={g.judul} aria-labelledby={`${idJudul}-${g.satuan}`}>
          <h3 id={`${idJudul}-${g.satuan}`} className="flex items-baseline gap-2 bg-muted/50 px-4 py-2 text-sm font-semibold">
            {g.judul}
            <span className="text-xs font-normal text-muted-foreground">{formatNumber(g.isi.length)} jenis</span>
          </h3>
          {g.isi.length === 0 ? (
            <p className="px-4 py-3 text-sm text-muted-foreground">Tidak ada pada periode ini.</p>
          ) : (
            <Table className="table-fixed">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>{g.judul === "Tindakan" ? "Tindakan SIMGOS" : "Diagnosa (ICD-10)"}</TableHead>
                  <TableHead className="w-[38%]">Masuk ke baris</TableHead>
                  <TableHead className="w-20 text-right">Jumlah</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {g.isi.map((s) => {
                  const st = STATUS[s.status];
                  return (
                    <TableRow key={`${s.sumber}:${s.kode}`} className={cn(s.rlId == null && s.status !== "belum" && "text-muted-foreground")}>
                      <TableCell className="whitespace-normal">
                        <span className="block wrap-anywhere">{s.nama}</span>
                        <span className="block text-xs text-muted-foreground tabular-nums">{s.kode}</span>
                        <Keterangan s={s} />
                      </TableCell>
                      <TableCell className="whitespace-normal">
                        {s.rlId != null ? (
                          <span className={cn(s.rlId != null && "text-foreground")}>
                            {s.rlId}. {BUTIR_BY_ID.get(s.rlId)?.nama}
                          </span>
                        ) : s.status === "belum" ? null : (
                          "Tidak dilaporkan"
                        )}
                        {st && (
                          <Badge variant={st.varian} className="mt-1 flex">
                            {st.label}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(s.n)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </section>
      ))}
    </div>
  );
}
