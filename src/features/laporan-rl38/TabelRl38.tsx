"use client";

import { Badge } from "@/components/shadcn/badge";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { GRUP_RL38 } from "@/server/modules/rl38/rl38.constants";
import type { BarisRl38, Rl38Result, TindakanRl38 } from "@/server/modules/rl38/rl38.types";

const desimal = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });

/*
 * Kedua tabel bertumpuk saat wadahnya sempit (container query): nama di atas,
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

/** Sumber baris: tindakan SIMGOS dan berapa hasil yang membentuk rata-rata. */
function keterangan(b: BarisRl38): string {
  const n = b.nilai.nRataLk + b.nilai.nRataPr;
  const asal = b.tindakan.join(", ");
  if (!b.berRata || b.tindakan.length === 0) return asal;
  return `${asal} · ${n > 0 ? `rata-rata dari ${formatNumber(n)} hasil` : "belum ada angka hasil"}`;
}

/** Formulir RL 3.8 urut juknis: satu `tbody` per kelompok pemeriksaan. */
export function TabelFormulir({ result, semua }: { result: Rl38Result; semua: boolean }) {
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
              <th key={i} scope="col" className={cn(TH, "w-28 text-right", i % 2 === 0 && "border-l")}>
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
              const ket = keterangan(b);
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
                    <Rata n={n.rataLk} />
                  </td>
                  <td data-label="Rata-rata P" className={ANGKA}>
                    <Rata n={n.rataPr} />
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

function Rata({ n }: { n: number | null }) {
  if (n == null) {
    return (
      <span className="text-muted-foreground">
        <span aria-hidden>–</span>
        <span className="sr-only">tidak ada</span>
      </span>
    );
  }
  return <>{desimal.format(n)}</>;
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
