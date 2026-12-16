"use client";

import { AlertTriangle } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { GRUP_RL38 } from "@/server/modules/rl38/rl38.constants";
import { barisSirs, selRata } from "@/server/modules/rl38/rl38.hitung";
import type { BarisRl38, Rl38Result, TindakanRl38 } from "@/server/modules/rl38/rl38.types";

const desimal = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });
/** Tanpa pemisah ribuan: kolom angka SIRS membaca "1.470" sebagai 1,47. */
const polos = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2, useGrouping: false });

/*
 * Semua tabel bertumpuk saat wadahnya sempit (container query): nama di atas,
 * angka berlabel di bawahnya. Label diambil dari `data-label` lewat ::before,
 * sehingga kepala kolom yang disembunyikan tetap terbaca di tiap angka.
 */
const TABEL = "block w-full text-sm @2xl:table @2xl:border-separate @2xl:border-spacing-0";
const TH = "border-b bg-muted px-3 py-2 text-xs font-medium text-muted-foreground";
const TR = "grid border-b px-3 py-2.5 transition-colors hover:bg-muted/40 @2xl:table-row @2xl:p-0";
const SEL = "@2xl:border-b @2xl:px-3 @2xl:py-2";
const ANGKA = cn(
  SEL,
  "tabular-nums before:block before:text-[11px] before:text-muted-foreground before:content-[attr(data-label)] @2xl:text-right @2xl:before:hidden",
);

function Bilangan({ n, tebal }: { n: number; tebal?: boolean }) {
  return <span className={cn(n === 0 && "text-muted-foreground", tebal && "font-semibold")}>{formatNumber(n)}</span>;
}

/** Sumber baris: tindakan SIMGOS, dan dari mana rata-ratanya (atau mengapa tidak ada). */
function keterangan(b: BarisRl38, gabung: boolean): string {
  const asal = b.tindakan.join(", ");
  if (b.tindakan.length === 0) return asal;
  if (b.jenisRata === "titer") return `${asal} · satu kesimpulan per pemeriksaan, Positif bila ada titer di atas 1/80`;
  if (b.jenisRata === "kesimpulan") return `${asal} · satu kesimpulan per pemeriksaan`;
  if (b.jenisRata === "teks") return `${asal} · jumlah tiap hasil`;
  if (gabung && b.gabungan) {
    const n = b.gabungan.nRataLk + b.gabungan.nRataPr;
    return `${asal} · rata-rata gabungan ${b.komponen.map((k) => k.nama).join(", ")} dari ${formatNumber(n)} angka`;
  }
  const n = Math.max(b.nilai.nRataLk + b.nilai.nRataPr, ...b.komponen.map((k) => k.nRataLk + k.nRataPr));
  if (n === 0) return `${asal} · belum ada angka hasil`;
  return `${asal} · rata-rata ${b.jenisRata === "komponen" ? "per komponen " : ""}dari ${formatNumber(n)} hasil`;
}

/** Formulir RL 3.8 urut juknis: satu `tbody` per kelompok pemeriksaan. */
export function TabelFormulir({ result, semua, gabung }: { result: Rl38Result; semua: boolean; gabung: boolean }) {
  const perGrup = Map.groupBy(
    result.baris.filter((b) => semua || b.nilai.lk + b.nilai.pr > 0),
    (b) => b.grup,
  );
  return (
    <div className="@container" data-tabel="formulir">
      <table className={TABEL}>
        <caption className="sr-only">RL 3.8 {result.judulPeriode}: jumlah pemeriksaan dan nilai rata-rata hasil</caption>
        <thead className="hidden @2xl:table-header-group">
          <tr>
            <th rowSpan={2} scope="col" className={cn(TH, "text-left align-bottom")}>
              Jenis pemeriksaan
            </th>
            <th colSpan={2} scope="colgroup" className={cn(TH, "border-l text-center")}>
              Jumlah pemeriksaan
            </th>
            <th colSpan={2} scope="colgroup" className={cn(TH, "border-l text-center")}>
              Nilai rata-rata
            </th>
          </tr>
          <tr>
            {["Laki-laki", "Perempuan", "Laki-laki", "Perempuan"].map((x, i) => (
              <th key={i} scope="col" className={cn(TH, "text-right", i < 2 ? "w-28" : "w-40", i % 2 === 0 && "border-l")}>
                {x}
              </th>
            ))}
          </tr>
        </thead>
        {GRUP_RL38.filter((g) => perGrup.has(g.no)).map((g) => (
          <tbody key={g.no} className="block @2xl:table-row-group">
            {g.rincian.length > 0 && (
              <tr className="block @2xl:table-row">
                <th scope="rowgroup" colSpan={5} className="block border-b bg-muted/60 px-3 py-1.5 text-left text-[13px] font-semibold @2xl:table-cell">
                  {g.no}. {g.nama}
                </th>
              </tr>
            )}
            {perGrup.get(g.no)!.map((b) => {
              const n = b.nilai;
              const ket = keterangan(b, gabung);
              return (
                <tr key={b.id} data-baris={b.id} className={cn(TR, "grid-cols-4 gap-x-2 gap-y-1.5")}>
                  <th scope="row" className={cn(SEL, "col-span-4 min-w-0 text-left font-normal")}>
                    <span className="font-medium">
                      <span className="mr-1.5 text-muted-foreground tabular-nums">{b.kode}</span>
                      {b.nama}
                    </span>
                    {ket && <span className="block text-xs text-muted-foreground">{ket}</span>}
                  </th>
                  <td data-label="Jumlah L" className={cn(ANGKA, "@2xl:border-l")}>
                    <Bilangan n={n.lk} />
                  </td>
                  <td data-label="Jumlah P" className={ANGKA}>
                    <Bilangan n={n.pr} />
                  </td>
                  <td data-label="Rata-rata L" className={cn(ANGKA, "@2xl:border-l")}>
                    <Rata b={b} sisi="lk" gabung={gabung} />
                  </td>
                  <td data-label="Rata-rata P" className={ANGKA}>
                    <Rata b={b} sisi="pr" gabung={gabung} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        ))}
      </table>
    </div>
  );
}

function Rata({ b, sisi, gabung }: { b: BarisRl38; sisi: "lk" | "pr"; gabung: boolean }) {
  const s = selRata(b, sisi, gabung);
  if (s.jenis === "angka") return <>{desimal.format(s.n)}</>;
  if (s.jenis === "keterangan") return <span className="text-xs text-muted-foreground">{s.teks}</span>;
  if (s.jenis === "komponen") {
    return (
      <ul>
        {s.isi.map((k) => (
          <li key={k.nama}>
            <span className="text-xs text-muted-foreground">{k.nama}</span> {desimal.format(k.n)}
          </li>
        ))}
      </ul>
    );
  }
  if (s.jenis === "hasil") {
    return (
      <ul className="space-y-1.5 leading-snug">
        {s.isi.map((x) => (
          <li key={x.nama ?? ""}>
            {x.nama && <span className="text-xs text-muted-foreground">{x.nama}</span>}
            <ul>
              {x.hasil.map((h) => (
                <li key={h.hasil}>
                  <span className="text-xs text-muted-foreground">{h.hasil}:</span> {formatNumber(h.n)}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <span className="text-muted-foreground">
      <span aria-hidden>–</span>
      <span className="sr-only">tidak ada pemeriksaan</span>
    </span>
  );
}

/** Isi form input SIRS 6: baris yang dicentang dan keempat angkanya, satu angka per kolom. */
export function TabelSirs({ result, gabung }: { result: Rl38Result; gabung: boolean }) {
  const baris = barisSirs(result.baris, gabung);
  return (
    <div className="@container" data-tabel="sirs">
      <p id="rl38-sirs-petunjuk" className="border-b px-3 py-2.5 text-sm text-muted-foreground">
        Di form RL 3.8 SIRS, centang {baris.length} pemeriksaan ini lalu salin keempat angkanya. Pemeriksaan lain tidak perlu dicentang.
      </p>
      <table className={TABEL} aria-describedby="rl38-sirs-petunjuk">
        <caption className="sr-only">Angka untuk form input RL 3.8 SIRS, {result.judulPeriode}</caption>
        <thead className="hidden @2xl:table-header-group">
          <tr>
            <th rowSpan={2} scope="col" className={cn(TH, "text-left align-bottom")}>
              Jenis pemeriksaan
            </th>
            <th colSpan={2} scope="colgroup" className={cn(TH, "border-l text-center")}>
              Jumlah pemeriksaan
            </th>
            <th colSpan={2} scope="colgroup" className={cn(TH, "border-l text-center")}>
              Rata-rata pemeriksaan
            </th>
          </tr>
          <tr>
            {["Laki-laki", "Perempuan", "Laki-laki", "Perempuan"].map((x, i) => (
              <th key={i} scope="col" className={cn(TH, "w-28 text-right", i % 2 === 0 && "border-l")}>
                {x}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="block @2xl:table-row-group">
          {baris.map((b) => (
            <tr key={b.id} data-sirs={b.id} className={cn(TR, "grid-cols-4 gap-x-2 gap-y-1.5")}>
              <th scope="row" className={cn(SEL, "col-span-4 min-w-0 text-left font-normal")}>
                <span className="font-medium">
                  <span className="mr-1.5 text-muted-foreground tabular-nums">{b.kode}</span>
                  {b.nama}
                </span>
                {b.catatan && (
                  <span className={cn("flex items-start gap-1 text-xs", b.perlu ? "font-medium text-warning-ink" : "text-muted-foreground")}>
                    {b.perlu && <AlertTriangle className="mt-0.5 size-3 shrink-0" aria-hidden />}
                    {b.catatan}
                  </span>
                )}
              </th>
              {(
                [
                  ["Jumlah L", b.lk],
                  ["Jumlah P", b.pr],
                  ["Rata-rata L", b.rataLk],
                  ["Rata-rata P", b.rataPr],
                ] as const
              ).map(([label, n], i) => (
                <td key={label} data-label={label} className={cn(ANGKA, i % 2 === 0 && "@2xl:border-l")}>
                  <span className={cn(n === 0 && "text-muted-foreground")}>{polos.format(n)}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StatusBaris({ t }: { t: TindakanRl38 }) {
  if (t.status === "belum") return <Badge variant="warning">Belum dipetakan</Badge>;
  if (t.status === "tidakDilaporkan") return <span className="text-muted-foreground">Tidak dilaporkan</span>;
  return (
    <ul className="flex flex-wrap gap-1">
      {t.baris.map((b) => (
        <li key={b.id}>
          <Badge variant="secondary" className="h-auto max-w-full py-0.5 text-left whitespace-normal">
            {b.kode} {b.nama}
          </Badge>
        </li>
      ))}
    </ul>
  );
}

/** Tindakan SIMGOS pada periode dan baris RL yang menerimanya. */
export function TabelTindakan({ result }: { result: Rl38Result }) {
  const kolom = [
    { label: "Laki-laki", ambil: (t: TindakanRl38) => t.lk, total: result.total.lk },
    { label: "Perempuan", ambil: (t: TindakanRl38) => t.pr, total: result.total.pr },
    { label: "Tanpa hasil", ambil: (t: TindakanRl38) => t.tanpaHasil, total: result.tanpaHasil },
    { label: "Di luar lab", ambil: (t: TindakanRl38) => t.luarLab, total: result.luarLab },
  ];
  return (
    <div className="@container" data-tabel="tindakan">
      <table className={TABEL}>
        <caption className="sr-only">Tindakan laboratorium SIMGOS {result.judulPeriode} dan baris RL 3.8 yang menerimanya</caption>
        <thead className="hidden @2xl:table-header-group">
          <tr>
            <th scope="col" className={cn(TH, "text-left")}>
              Tindakan SIMGOS
            </th>
            <th scope="col" className={cn(TH, "text-left")}>
              Baris RL 3.8
            </th>
            {kolom.map((k) => (
              <th key={k.label} scope="col" className={cn(TH, "w-24 text-right")}>
                {k.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="block @2xl:table-row-group">
          {result.tindakan.map((t) => (
            <tr key={t.id} data-tindakan={t.id} className={cn(TR, "grid-cols-4 gap-x-2 gap-y-1.5")}>
              <th scope="row" className={cn(SEL, "col-span-4 text-left font-medium")}>
                {t.nama}
              </th>
              <td className={cn(SEL, "col-span-4")}>
                <StatusBaris t={t} />
              </td>
              {kolom.map((k) => (
                <td key={k.label} data-label={k.label} className={ANGKA}>
                  <Bilangan n={k.ambil(t)} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot className="block @2xl:table-footer-group">
          <tr className={cn(TR, "grid-cols-4 gap-x-2 gap-y-1.5 bg-muted/60")}>
            <th scope="row" colSpan={2} className={cn(SEL, "col-span-4 text-left font-semibold")}>
              Jumlah tindakan
            </th>
            {kolom.map((k) => (
              <td key={k.label} data-label={k.label} className={ANGKA}>
                <Bilangan n={k.total} tebal />
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
