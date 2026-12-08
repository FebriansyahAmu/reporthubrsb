"use client";

import { useMemo, useRef, useState } from "react";
import { ClipboardList, Stethoscope } from "lucide-react";
import { cn } from "@/lib/cn";
import { useAsyncData } from "@/lib/useAsyncData";
import type {
  CaraBayar,
  JenisLayanan,
  RuanganOption,
  TindakLanjut,
} from "@/server/modules/pengunjung/pengunjung.types";
import {
  FilterBar,
  presetRange,
  type FilterValues,
  type PresetKey,
} from "./pengunjung-shared";
import { PengunjungDaftar } from "./PengunjungDaftar";
import { DpjpAnalisisView } from "./DpjpAnalisisView";

type TabKey = "daftar" | "dpjp";

const TAB = [
  { key: "daftar", label: "Daftar Kunjungan", ket: "Daftar pasien per kunjungan", ikon: ClipboardList },
  { key: "dpjp", label: "Analisis per DPJP", ket: "Rata-rata kunjungan per pasien & per hari", ikon: Stethoscope },
] as const;

async function fetchRuangan(): Promise<RuanganOption[]> {
  const res = await fetch(`/api/laporan/pengunjung/ruangan`);
  if (!res.ok) throw new Error("Gagal memuat ruangan");
  return ((await res.json()) as { data: RuanganOption[] }).data;
}

/**
 * Halaman "Laporan Pengunjung Per Pasien": dua tab (Daftar & Analisis per DPJP)
 * berbagi satu kartu filter. Filter dikelola di sini agar tetap saat berpindah
 * tab; seleksi tab lewat aktivasi (panah memindah fokus) karena memuat data.
 */
export function PengunjungHalaman() {
  const initial = useMemo(() => presetRange("bulan-ini"), []);
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [preset, setPreset] = useState<PresetKey | "">("bulan-ini");
  const [jenis, setJenis] = useState<JenisLayanan>(2);
  const [ruangan, setRuangan] = useState("");
  const [caraBayar, setCaraBayar] = useState<CaraBayar>(0);
  const [tindak, setTindak] = useState<TindakLanjut>("all");
  const [tab, setTab] = useState<TabKey>("daftar");
  const tombol = useRef<Partial<Record<TabKey, HTMLButtonElement | null>>>({});

  const ruang = useAsyncData<RuanganOption[]>(fetchRuangan, []);
  const rangeInvalid = !!from && !!to && from > to;
  const hasFilter =
    jenis !== 2 || ruangan !== "" || caraBayar !== 0 || tindak !== "all" || preset !== "bulan-ini";

  const roomOptions = useMemo(() => {
    const rooms = (ruang.result ?? [])
      .filter((r) => r.jenis === jenis)
      .map((r) => ({ value: r.id, label: r.nama }));
    return [{ value: "", label: "Semua ruangan" }, ...rooms];
  }, [ruang.result, jenis]);

  const filter: FilterValues = { from, to, jenis, ruangan, caraBayar, tindak };

  function applyPreset(key: PresetKey) {
    const r = presetRange(key);
    setFrom(r.from);
    setTo(r.to);
    setPreset(key);
  }
  function changeJenis(j: JenisLayanan) {
    setJenis(j);
    setRuangan("");
    setTindak("all");
  }
  function resetFilter() {
    applyPreset("bulan-ini");
    changeJenis(2);
    setCaraBayar(0);
  }

  function pilih(t: TabKey) {
    setTab(t);
    tombol.current[t]?.scrollIntoView({ block: "nearest", inline: "nearest", container: "nearest" } as ScrollIntoViewOptions);
  }
  function onKeyDown(e: React.KeyboardEvent) {
    const urutan = TAB.map((t) => t.key);
    const kini = urutan.findIndex((k) => tombol.current[k] === document.activeElement);
    if (kini < 0) return;
    let tujuan: number | null = null;
    if (e.key === "ArrowRight") tujuan = (kini + 1) % urutan.length;
    else if (e.key === "ArrowLeft") tujuan = (kini - 1 + urutan.length) % urutan.length;
    else if (e.key === "Home") tujuan = 0;
    else if (e.key === "End") tujuan = urutan.length - 1;
    if (tujuan === null) return;
    e.preventDefault();
    tombol.current[urutan[tujuan]]?.focus();
  }

  return (
    <div className="space-y-5">
      <FilterBar
        {...filter}
        preset={preset}
        roomOptions={roomOptions}
        rangeInvalid={rangeInvalid}
        hasFilter={hasFilter}
        onPreset={applyPreset}
        onFrom={(v) => {
          setFrom(v);
          setPreset("");
        }}
        onTo={(v) => {
          setTo(v);
          setPreset("");
        }}
        onJenis={changeJenis}
        onRuangan={setRuangan}
        onCaraBayar={setCaraBayar}
        onTindak={setTindak}
        onReset={resetFilter}
      />

      <div role="tablist" aria-label="Tampilan Laporan Pengunjung" onKeyDown={onKeyDown} className="flex overflow-x-auto border-b border-border">
        {TAB.map((t) => {
          const Ikon = t.ikon;
          const aktif = tab === t.key;
          return (
            <button
              key={t.key}
              ref={(el) => {
                tombol.current[t.key] = el;
              }}
              id={`pgj-tab-${t.key}`}
              type="button"
              role="tab"
              aria-selected={aktif}
              tabIndex={aktif ? 0 : -1}
              onClick={() => pilih(t.key)}
              className={cn(
                "relative flex min-h-11 flex-none items-start gap-2.5 px-3 pt-2 pb-3 text-left transition-colors sm:px-4",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-ring",
                "after:absolute after:inset-x-2 after:bottom-0 after:border-b-[3px] after:border-transparent after:content-['']",
                "aria-selected:text-brand aria-selected:after:border-brand",
                aktif ? "text-brand" : "text-fg-muted hover:text-fg",
              )}
            >
              <Ikon className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span className="min-w-0">
                <span className="block text-sm font-semibold whitespace-nowrap">{t.label}</span>
                <span className="hidden text-[11px] font-normal text-fg-subtle sm:block">{t.ket}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div role="tabpanel" aria-labelledby={`pgj-tab-${tab}`} tabIndex={0} className="focus-visible:outline-none">
        {tab === "daftar" ? <PengunjungDaftar filter={filter} /> : <DpjpAnalisisView filter={filter} />}
      </div>
    </div>
  );
}
