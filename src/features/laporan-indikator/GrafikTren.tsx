"use client";

import { useState, type PointerEvent } from "react";
import { niceMax } from "@/components/charts/format";
import { useMeasure } from "@/components/charts/useMeasure";
import type { InfoIndikator } from "@/server/modules/indikator-ranap/indikator.constants";
import { angka1, bulanPendek, labelKunci, nilai2 } from "./format";

const H = 232;
const M = { top: 18, right: 16, bottom: 26, left: 44 };

/**
 * Tren satu indikator per bulan: garis tunggal di atas rentang ideal. Bulan yang tidak
 * bisa dihitung memutus garis, bukan digambar nol. Semua nilainya juga ada di tab Per bulan.
 */
export function GrafikTren({ info, titik, sorot }: { info: InfoIndikator; titik: { kunci: string; nilai: number | null }[]; sorot: string | null }) {
  const [ref, lebar] = useMeasure<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const dalamW = Math.max(0, lebar - M.left - M.right);
  const dalamH = H - M.top - M.bottom;
  const maksY = niceMax(Math.max(info.ideal.maks, ...titik.map((t) => t.nilai ?? 0)));
  const langkah = dalamW / Math.max(1, titik.length);
  const x = (i: number) => M.left + (i + 0.5) * langkah;
  const y = (v: number) => M.top + dalamH - (v / maksY) * dalamH;

  const garis = titik
    .map((t, i) => (t.nilai == null ? "" : `${i > 0 && titik[i - 1].nilai != null ? "L" : "M"}${x(i)},${y(t.nilai)}`))
    .join("");
  // Satu label langsung: bulan terpilih, selain itu bulan terakhir yang punya nilai.
  const terakhir = titik.findLastIndex((t) => t.nilai != null);
  const iSorot = titik.findIndex((t) => t.kunci === sorot && t.nilai != null);
  const iLabel = iSorot >= 0 ? iSorot : terakhir;
  // Titik rapat menutupi garisnya: di layar sempit hanya titik berlabel, tersorot, dan yang berdiri sendiri.
  const tampilTitik = (i: number) => langkah >= 28 || i === hover || i === iLabel || (titik[i - 1]?.nilai == null && titik[i + 1]?.nilai == null);
  const adaMin = info.ideal.min != null;
  const labelIdeal = adaMin ? `Ideal ${info.teksIdeal}` : `Batas ${info.ideal.maks}`;

  const gerak = (e: PointerEvent<SVGSVGElement>) => {
    const i = Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left - M.left) / langkah);
    setHover(i >= 0 && i < titik.length ? i : null);
  };
  const h = hover != null ? titik[hover] : null;

  return (
    <div ref={ref} className="relative" style={{ height: H }}>
      {lebar > 0 && (
        <svg
          width={lebar}
          height={H}
          role="img"
          aria-label={`${info.nama} per bulan. ${labelIdeal}. ${titik.map((t) => `${labelKunci(t.kunci)} ${t.nilai == null ? "tidak bisa dihitung" : nilai2(t.nilai)}`).join(", ")}`}
          className="touch-pan-y"
          onPointerMove={gerak}
          onPointerDown={gerak}
          onPointerLeave={() => setHover(null)}
        >
          {adaMin && (
            <rect x={M.left} y={y(info.ideal.maks)} width={dalamW} height={y(info.ideal.min!) - y(info.ideal.maks)} fill="var(--chart-track)" />
          )}
          {[0, 1, 2, 3, 4, 5].map((k) => {
            const v = (maksY / 5) * k;
            return (
              <g key={k}>
                <line x1={M.left} x2={lebar - M.right} y1={y(v)} y2={y(v)} stroke="var(--chart-grid)" strokeWidth={1} />
                <text x={M.left - 8} y={y(v) + 3.5} textAnchor="end" fontSize={11} fill="var(--fg-muted)">
                  {angka1(v)}
                </text>
              </g>
            );
          })}
          {[info.ideal.min, info.ideal.maks].map(
            (v) =>
              v != null && <line key={v} x1={M.left} x2={lebar - M.right} y1={y(v)} y2={y(v)} stroke="var(--fg-muted)" strokeWidth={1.5} strokeDasharray="6 4" opacity={0.6} />,
          )}
          <text x={lebar - M.right} y={y(info.ideal.maks) - 5} textAnchor="end" fontSize={11} fill="var(--fg-muted)">
            {labelIdeal}
          </text>
          {titik.map((t, i) => (
            <text key={t.kunci} x={x(i)} y={H - 8} textAnchor="middle" fontSize={11} fontWeight={t.kunci === sorot ? 600 : 400} fill={t.kunci === sorot ? "var(--fg)" : "var(--fg-muted)"}>
              {langkah < 26 ? bulanPendek(t.kunci).charAt(0) : bulanPendek(t.kunci)}
            </text>
          ))}
          {hover != null && <line x1={x(hover)} x2={x(hover)} y1={M.top} y2={M.top + dalamH} stroke="var(--fg-muted)" strokeWidth={1} opacity={0.5} />}
          <path d={garis} fill="none" stroke="var(--brand)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          {titik.map(
            (t, i) =>
              t.nilai != null &&
              tampilTitik(i) && (
                <circle key={t.kunci} cx={x(i)} cy={y(t.nilai)} r={i === hover || i === iLabel ? 5 : 4} fill="var(--brand)" stroke="var(--surface)" strokeWidth={2} />
              ),
          )}
          {iLabel >= 0 && hover == null && (
            <text
              x={x(iLabel)}
              y={y(titik[iLabel].nilai!) < M.top + 14 ? y(titik[iLabel].nilai!) + 20 : y(titik[iLabel].nilai!) - 10}
              textAnchor="middle"
              fontSize={12}
              fontWeight={600}
              fill="var(--fg)"
              stroke="var(--surface)"
              strokeWidth={4}
              paintOrder="stroke"
            >
              {nilai2(titik[iLabel].nilai)}
            </text>
          )}
        </svg>
      )}
      {h && (
        <div
          className="pointer-events-none absolute top-0 z-10 w-max max-w-44 -translate-x-1/2 rounded-lg border bg-popover px-3 py-2 text-xs shadow-md"
          style={{ left: Math.min(Math.max(x(hover!), 88), Math.max(88, lebar - 88)) }}
        >
          <p className="text-sm font-semibold tabular-nums">{h.nilai == null ? "Tidak bisa dihitung" : `${nilai2(h.nilai)} ${info.satuan}`}</p>
          <p className="text-muted-foreground">
            {info.singkatan}, {labelKunci(h.kunci)}
          </p>
        </div>
      )}
    </div>
  );
}
