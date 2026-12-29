"use client";

import { useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Award, CalendarRange, Info, MapPin, Search, TriangleAlert, X } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { ToggleGroup, ToggleGroupItem } from "@/components/shadcn/toggle-group";
import { Card } from "@/components/ui/Card";
import { Input, InputWithIcon, Label } from "@/components/ui/Field";
import { Skeleton } from "@/components/ui/Skeleton";
import { NumberedPagination } from "@/components/ui/NumberedPagination";
import { EmptyState, ErrorState } from "@/components/feedback/States";
import { useAsyncData } from "@/lib/useAsyncData";
import { addDays, formatDate, formatNumber, toLocalDateInput } from "@/lib/format";
import { cn } from "@/lib/cn";
import {
  PROFESI_PERAWAT,
  RENTANG_MAKS_HARI,
  RENTANG_PETUGAS_DEFAULT_HARI,
  TINDAKAN_TARIF,
} from "@/server/modules/audit-rme/kunjungan.constants";
import {
  BAND,
  BAND_TEKS,
  INTEGRITAS_BATAS,
  KOMPONEN,
  KOMPONEN_KEYS,
  KOMPONEN_PENDEK,
  komponenEkstrem,
  SKOR_SYARAT,
  tanpaInput,
  type BandKey,
  type KomponenKey,
} from "@/server/modules/audit-rme/skor";
import {
  fetchKepatuhanPetugas,
  fetchLokasiInput,
  type KepatuhanPetugas,
  type PetugasFilter,
  type PetugasSkorItem,
  type ProfesiRingkas,
} from "./audit.client";
import { EksporMenu } from "./Ekspor";
import { bacaLokasi, kodeLokasi, namaLokasi, opsiLokasiLain } from "./lokasi";
import { LokasiInput } from "./LokasiInput";
import { ProfilPetugasDrawer } from "./ProfilPetugasDrawer";
import type { LokasiSel } from "./RuanganRail";
import { BAND_STYLE, nilaiRingkas, PetugasAvatar, SkorBar, SkorPill } from "./SkorParts";

const PAGE_SIZE = 12;
const PODIUM_MAKS = 5;
const PRESETS = [7, 14, RENTANG_PETUGAS_DEFAULT_HARI];

const todayIso = () => toLocalDateInput(new Date());
const shiftIso = (iso: string, n: number) => toLocalDateInput(addDays(new Date(`${iso}T00:00:00`), n));

type SortKey = "skor" | KomponenKey | "hariAktif" | "pasien";
type Sort = { key: SortKey; dir: "desc" | "asc" };
/** Isi tabel peringkat: semua, yang punya skor, atau yang ditugaskan tetapi belum menginput. */
type Tampilan = "semua" | "dinilai" | "tanpa";

const profKey = (p: number | null) => String(p ?? "x");

/**
 * Kepatuhan Petugas (Fase 2 · K3): skor pengimputan per petugas, dibandingkan
 * dengan rekan seprofesi. Papan dua sisi (Teladan ↔ Perlu pembinaan) + tabel
 * peringkat berpaginasi; klik petugas → profil & bukti record. Petugas yang
 * ditugaskan di lokasi terpilih tetap tampil walau belum menginput.
 */
export function KepatuhanPetugasView() {
  const [to, setTo] = useState(todayIso);
  const [from, setFrom] = useState(() => shiftIso(todayIso(), -(RENTANG_PETUGAS_DEFAULT_HARI - 1)));
  const [lokasi, setLokasi] = useState<LokasiSel>({});
  const [profesiPilih, setProfesiPilih] = useState<string | null>(null);
  const [tampilan, setTampilan] = useState<Tampilan>("semua");
  const [rumus, setRumus] = useState(false);
  const tabelRef = useRef<HTMLDivElement>(null);
  const [profil, setProfil] = useState<PetugasSkorItem | null>(null);

  const filter: PetugasFilter = useMemo(
    () => ({ from, to, kelompok: lokasi.kelompok, jenis: lokasi.jenis, ruangan: lokasi.ruangan }),
    [from, to, lokasi],
  );
  const board = useAsyncData<KepatuhanPetugas>(() => fetchKepatuhanPetugas(filter), [JSON.stringify(filter)]);
  const daftarLokasi = useAsyncData(fetchLokasiInput, []);
  const grupLokasi = useMemo(() => (daftarLokasi.result ? opsiLokasiLain(daftarLokasi.result) : null), [daftarLokasi.result]);
  const kode = kodeLokasi(lokasi);
  const diLokasi = namaLokasi(kode, grupLokasi ?? []);
  const data = board.result;

  const profesiList = data?.profesi ?? [];
  const aktif =
    profesiList.find((p) => profKey(p.profesi) === profesiPilih) ??
    profesiList.find((p) => p.profesi === PROFESI_PERAWAT) ??
    profesiList[0];
  const items = useMemo(() => (data && aktif ? data.items.filter((x) => x.profesi === aktif.profesi) : []), [data, aktif]);

  const activePreset = PRESETS.find((d) => to === todayIso() && from === shiftIso(to, -(d - 1)));

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-end">
          <div>
            <Label>Rentang hari dinas</Label>
            <div className="flex flex-wrap gap-1 rounded-[var(--radius-md)] border border-border bg-surface-2 p-1">
              {PRESETS.map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={activePreset === d}
                  onClick={() => {
                    const t = todayIso();
                    setTo(t);
                    setFrom(shiftIso(t, -(d - 1)));
                  }}
                  className={cn(
                    "rounded-[var(--radius-sm)] px-2.5 py-1.5 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring",
                    activePreset === d ? "bg-surface text-fg shadow-xs" : "text-fg-muted hover:text-fg",
                  )}
                >
                  {d} hari
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:w-[300px]">
            <div>
              <Label htmlFor="kp-from">Dari</Label>
              <Input
                id="kp-from"
                type="date"
                value={from}
                min={shiftIso(to, -(RENTANG_MAKS_HARI - 1))}
                max={to}
                onChange={(e) => e.target.value && setFrom(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="kp-to">Sampai</Label>
              <Input
                id="kp-to"
                type="date"
                value={to}
                min={from}
                max={todayIso()}
                onChange={(e) => {
                  const v = e.target.value;
                  if (!v) return;
                  setTo(v);
                  if (from < shiftIso(v, -(RENTANG_MAKS_HARI - 1))) setFrom(shiftIso(v, -(RENTANG_MAKS_HARI - 1)));
                  if (from > v) setFrom(v);
                }}
              />
            </div>
          </div>
          <div className="flex items-center gap-2 self-start xl:ml-auto xl:self-end">
            <button
              type="button"
              onClick={() => setRumus((v) => !v)}
              aria-expanded={rumus}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-md)] border border-border px-3 py-2 text-xs font-medium text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
            >
              <Info className="size-3.5" /> Cara skor dihitung
            </button>
            <EksporMenu laporan="petugas" params={filter} disabled={!data || data.items.length === 0} />
          </div>
        </div>
        <div className="mt-4 border-t border-border pt-3">
          <LokasiInput
            value={kode}
            grup={grupLokasi}
            gagal={daftarLokasi.error}
            onMuatUlang={daftarLokasi.reload}
            onChange={(v) => setLokasi(bacaLokasi(v))}
          />
        </div>
      </Card>

      {rumus && <RumusSkor onClose={() => setRumus(false)} />}

      {board.loading && !data ? (
        <BoardSkeleton />
      ) : board.error ? (
        <Card className="overflow-hidden"><ErrorState onRetry={board.reload} /></Card>
      ) : !data || !aktif ? (
        <Card className="overflow-hidden">
          <EmptyState
            title="Belum ada input"
            description="Tidak ada input RME pada rentang ini, dan belum ada petugas yang ditugaskan di lokasi ini pada data Perawat Ruangan SIMGOS."
          />
        </Card>
      ) : (
        <div className={cn("space-y-4 transition-opacity", board.loading && "pointer-events-none opacity-60")}>
          {/* Profesi */}
          <div role="tablist" aria-label="Profesi" className="flex flex-wrap items-center gap-1.5">
            {profesiList.map((p) => {
              const on = p === aktif;
              return (
                <button
                  key={profKey(p.profesi)}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => setProfesiPilih(profKey(p.profesi))}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring",
                    on ? "border-brand bg-brand text-white" : "border-border bg-surface text-fg-muted hover:text-fg",
                  )}
                >
                  {p.label}
                  <span className={cn("text-xs tabular", on ? "text-white/80" : "text-fg-subtle")}>
                    {p.dinilai}/{p.total}
                  </span>
                </button>
              );
            })}
            <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-fg-muted">
              <CalendarRange className="size-3.5" />
              {formatDate(data.range.from)} – {formatDate(data.range.to)} · {data.range.hari} hari dinas
            </span>
          </div>

          <RingkasanProfesi
            p={aktif}
            items={items}
            lokasi={diLokasi}
            onTanpaInput={() => {
              setTampilan("tanpa");
              tabelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
          />

          <CatatanPenugasan penugasan={data.penugasan} lokasi={diLokasi} />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Podium jenis="TELADAN" items={items} onOpen={setProfil} />
            <Podium jenis="PEMBINAAN" items={items} onOpen={setProfil} />
          </div>

          <div ref={tabelRef} className="scroll-mt-20">
            <TabelPeringkat
              key={profKey(aktif.profesi)}
              label={aktif.label}
              items={items}
              tampilan={tampilan}
              onTampilan={setTampilan}
              onOpen={setProfil}
            />
          </div>
        </div>
      )}

      <ProfilPetugasDrawer item={profil} filter={filter} onClose={() => setProfil(null)} />
    </div>
  );
}

/* -------------------------------------------------------------- ringkasan */

const persen = (n: number, d: number) => (d ? `${formatNumber(Math.round((n / d) * 1000) / 10)}%` : "—");

function RingkasanProfesi({
  p,
  items,
  lokasi,
  onTanpaInput,
}: {
  p: ProfesiRingkas;
  items: PetugasSkorItem[];
  lokasi: string;
  onTanpaInput: () => void;
}) {
  const perBand = BAND.map((b) => ({ ...b, n: items.filter((x) => x.band === b.key).length }));
  const dinilai = perBand.reduce((s, b) => s + b.n, 0);
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-[repeat(5,minmax(0,1fr))_minmax(0,1.6fr)]">
      <Tile label="Petugas dinilai" value={`${p.dinilai}`} sub={`dari ${p.total - p.tanpaInput} yang menginput`} />
      {p.ditugaskan === 0 ? (
        <Tile label="Belum ada input" value="—" sub={`tidak ada ${p.label.toLowerCase()} di data Perawat Ruangan untuk ${lokasi}`} />
      ) : (
        <Tile
          label="Belum ada input"
          value={formatNumber(p.tanpaInput)}
          sub={`dari ${formatNumber(p.ditugaskan)} yang ditugaskan di ${lokasi}`}
          perhatian={p.tanpaInput > 0}
          onClick={p.tanpaInput > 0 ? onTanpaInput : undefined}
        />
      )}
      <Tile label="Median skor" value={p.medianSkor == null ? "—" : String(p.medianSkor)} sub={`${p.label} yang dinilai`} />
      <Tile label="TTV tepat waktu" value={persen(p.ttv - p.ttvTerlambat, p.ttv)} sub={`${formatNumber(p.ttv)} TTV · ${formatNumber(p.ttvTerlambat)} terlambat`} />
      <Tile className="max-md:col-span-2" label="Input dibatalkan" value={persen(p.batal, p.klinis + p.batal)} sub={`${formatNumber(p.batal)} dari ${formatNumber(p.klinis + p.batal)} input`} />
      <div className="rounded-[var(--radius-md)] border border-border bg-surface p-3 max-md:col-span-2">
        <p className="text-[11px] text-fg-muted">Sebaran pita skor</p>
        {dinilai === 0 ? (
          <p className="mt-2 text-sm text-fg-subtle">Belum ada yang dinilai.</p>
        ) : (
          <>
            <div className="mt-2 flex h-3 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={perBand.map((b) => `${b.label} ${b.n}`).join(", ")}>
              {perBand.map((b) => b.n > 0 && <span key={b.key} className={BAND_STYLE[b.key].solid} style={{ flexGrow: b.n }} />)}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
              {perBand.map((b) => {
                const Icon = BAND_STYLE[b.key].icon;
                return (
                  <span key={b.key} className="inline-flex items-center gap-1 text-[11px] text-fg-muted">
                    <Icon className={cn("size-3", BAND_STYLE[b.key].text)} aria-hidden />
                    {b.label} <b className="tabular text-fg">{b.n}</b>
                  </span>
                );
              })}
            </div>
          </>
        )}
        {p.tarif > 0 && (
          <p className="mt-2 border-t border-border pt-2 text-[11px] text-fg-muted">
            <b className="tabular text-fg">{formatNumber(p.tarif)}</b> item tarif (akomodasi, jasa, item obat, …) dikecualikan dari Tindakan.
          </p>
        )}
      </div>
    </div>
  );
}

function Tile({
  label,
  value,
  sub,
  perhatian,
  onClick,
  className,
}: {
  label: string;
  value: string;
  sub: string;
  /** Tandai perlu dilihat (latar kuning lembut + ikon). */
  perhatian?: boolean;
  onClick?: () => void;
  className?: string;
}) {
  const isi = (
    <>
      <span className={cn("flex items-center gap-1 text-[11px]", perhatian ? "font-medium text-warning-ink" : "text-fg-muted")}>
        {label}
        {perhatian && <TriangleAlert className="ml-auto size-3.5" aria-hidden />}
      </span>
      <span className="mt-1 block text-2xl font-semibold tabular text-fg">{value}</span>
      <span className={cn("mt-0.5 block text-[11px]", perhatian ? "text-fg-muted" : "text-fg-subtle")}>{sub}</span>
    </>
  );
  const kelas = cn(
    "rounded-[var(--radius-md)] border p-3 text-left",
    perhatian ? "border-warning/40 bg-warning-soft" : "border-border bg-surface",
    className,
  );
  if (!onClick) return <div className={kelas}>{isi}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      // Isi <button> bawaannya di tengah; kolom flex menyejajarkannya dengan kartu lain.
      className={cn(kelas, "flex flex-col items-stretch justify-start transition-colors hover:border-warning focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring")}
    >
      {isi}
      <span className="sr-only">Tampilkan di tabel</span>
    </button>
  );
}

/** Keterbatasan data penugasan SIMGOS yang perlu diketahui pembaca papan; tanpa itu tidak tampil. */
function CatatanPenugasan({ penugasan, lokasi }: { penugasan: KepatuhanPetugas["penugasan"]; lokasi: string }) {
  const teks =
    penugasan.orang === 0
      ? `Belum ada petugas yang ditugaskan di ${lokasi} pada data Perawat Ruangan SIMGOS, jadi yang tampil hanya petugas yang menginput.`
      : penugasan.tanpaAkun > 0
        ? `${formatNumber(penugasan.tanpaAkun)} petugas yang ditugaskan di ${lokasi} tidak punya akun SIMGOS aktif, jadi tidak ada di daftar ini.`
        : null;
  if (!teks) return null;
  return (
    <p className="flex items-start gap-2 rounded-[var(--radius-md)] border border-border bg-surface-2/60 px-3 py-2 text-xs text-fg-muted">
      <Info className="mt-px size-3.5 shrink-0" aria-hidden />
      {teks}
    </p>
  );
}

/* ----------------------------------------------------------------- podium */

function Podium({ jenis, items, onOpen }: { jenis: Extract<BandKey, "TELADAN" | "PEMBINAAN">; items: PetugasSkorItem[]; onOpen: (it: PetugasSkorItem) => void }) {
  const teladan = jenis === "TELADAN";
  const band = BAND.find((b) => b.key === jenis)!;
  const semua = items
    .filter((x) => x.band === jenis)
    .sort((a, b) => (teladan ? a.peringkat! - b.peringkat! : a.skor! - b.skor! || b.peringkat! - a.peringkat!));
  const tampil = semua.slice(0, PODIUM_MAKS);
  const Icon = teladan ? Award : TriangleAlert;
  const batasAtas = BAND[BAND.findIndex((b) => b.key === jenis) - 1]?.min;

  return (
    <Card className="overflow-hidden">
      <div className={cn("flex items-center gap-2 border-b border-border px-4 py-3", teladan ? "bg-success-soft/50" : "bg-danger-soft/50")}>
        <Icon className={cn("size-4", teladan ? "text-success" : "text-danger")} aria-hidden />
        <h3 className="text-sm font-semibold text-fg">{band.label}</h3>
        <span className="text-xs text-fg-muted">
          {teladan ? `skor ≥ ${band.min}` : `skor < ${batasAtas}`} · {semua.length} petugas
        </span>
      </div>
      {tampil.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-fg-muted">
          {teladan ? `Belum ada petugas dengan skor ≥ ${band.min}.` : `Tidak ada petugas dengan skor di bawah ${batasAtas}.`}
        </p>
      ) : (
        <ol className="divide-y divide-border">
          {tampil.map((it) => {
            const { kuat, lemah } = komponenEkstrem(it);
            const sorot = teladan ? kuat : lemah;
            return (
              <li key={it.id}>
                <button
                  type="button"
                  onClick={() => onOpen(it)}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-surface-2/60 focus-visible:bg-surface-2/60 focus-visible:outline-none"
                >
                  <span className="w-6 shrink-0 text-center text-xs font-semibold tabular text-fg-muted">#{it.peringkat}</span>
                  <PetugasAvatar nama={it.nama} profesi={it.profesi} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-fg">{it.nama ?? `#${it.id}`}</span>
                    <span className="block truncate text-[11px] text-fg-muted">
                      {sorot && (
                        <>
                          {teladan ? "Terkuat" : "Terlemah"}: {KOMPONEN_PENDEK[sorot]} {it.komponen[sorot].skor}
                        </>
                      )}
                      {" · "}
                      {formatNumber(it.klinis)} input · {formatNumber(it.hariAktif)} hari
                    </span>
                  </span>
                  <SkorPill skor={it.skor} band={it.band} size="sm" />
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}

/* --------------------------------------------------------- tabel peringkat */

const SORT_VALUE: Record<SortKey, (it: PetugasSkorItem) => number | null> = {
  skor: (it) => it.skor,
  aktivitas: (it) => it.komponen.aktivitas.skor,
  kontribusiRi: (it) => it.komponen.kontribusiRi.skor,
  ketepatanTtv: (it) => it.komponen.ketepatanTtv.skor,
  integritas: (it) => it.komponen.integritas.skor,
  hariAktif: (it) => it.hariAktif,
  pasien: (it) => it.pasien,
};

function TabelPeringkat({
  label,
  items,
  tampilan,
  onTampilan,
  onOpen,
}: {
  label: string;
  items: PetugasSkorItem[];
  tampilan: Tampilan;
  onTampilan: (t: Tampilan) => void;
  onOpen: (it: PetugasSkorItem) => void;
}) {
  const [sort, setSort] = useState<Sort>({ key: "skor", dir: "desc" });
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const topRef = useRef<HTMLDivElement>(null);

  const opsiTampilan: { value: Tampilan; label: string; n: number }[] = [
    { value: "semua", label: "Semua", n: items.length },
    { value: "dinilai", label: "Dinilai", n: items.filter((x) => x.dinilai).length },
    { value: "tanpa", label: "Belum ada input", n: items.filter(tanpaInput).length },
  ];
  const rows = useMemo(() => {
    const cari = q.trim().toLowerCase();
    const get = SORT_VALUE[sort.key];
    const arah = sort.dir === "desc" ? -1 : 1;
    return items
      .filter((x) => (tampilan === "semua" || (tampilan === "dinilai" ? x.dinilai : tanpaInput(x))) && (!cari || `${x.nama ?? ""} ${x.login ?? ""}`.toLowerCase().includes(cari)))
      .sort((a, b) => {
        const va = get(a);
        const vb = get(b);
        if (va == null || vb == null) return va == null ? (vb == null ? 0 : 1) : -1; // kosong selalu di bawah
        return (va - vb) * arah || (a.peringkat ?? Infinity) - (b.peringkat ?? Infinity);
      });
  }, [items, sort, q, tampilan]);

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const hal = Math.min(page, totalPages);
  const tampil = rows.slice((hal - 1) * PAGE_SIZE, hal * PAGE_SIZE);

  const urut = (key: SortKey) => {
    setSort((s) => (s.key === key ? { key, dir: s.dir === "desc" ? "asc" : "desc" } : { key, dir: "desc" }));
    setPage(1);
  };

  return (
    <Card className="overflow-hidden">
      <div ref={topRef} className="scroll-mt-4" aria-hidden />
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3">
        <h3 className="text-sm font-semibold text-fg">Peringkat {label}</h3>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <ToggleGroup
            aria-label="Petugas yang ditampilkan"
            size="sm"
            spacing={0.5}
            value={[tampilan]}
            onValueChange={(v) => {
              if (!v[0]) return;
              onTampilan(v[0] as Tampilan);
              setPage(1);
            }}
            className="max-w-full flex-wrap bg-muted p-0.5"
          >
            {opsiTampilan.map((o) => (
              <ToggleGroupItem
                key={o.value}
                value={o.value}
                className="gap-1.5 text-muted-foreground hover:bg-transparent aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-xs pointer-coarse:h-10"
              >
                {o.label}
                <span className="text-xs tabular-nums opacity-80">{o.n}</span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <div className="w-56">
            <InputWithIcon
              icon={<Search className="size-4" />}
              placeholder="Cari nama petugas…"
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              aria-label="Cari nama petugas"
            />
          </div>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="px-4 py-10 text-center text-sm text-fg-muted">
          {tampilan === "tanpa" && !q.trim() ? "Tidak ada petugas ruangan yang belum menginput." : "Tidak ada petugas yang cocok."}
        </p>
      ) : (
        // `relative`: teks sr-only (absolute) di sel tetap terkurung wadah gulir — tanpa ini halaman melebar di HP.
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[880px] text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-2/50 text-left text-[11px] font-semibold tracking-wide text-fg-muted uppercase">
                <th scope="col" className="w-12 px-4 py-2">#</th>
                <th scope="col" className="px-2 py-2">Petugas</th>
                <SortTh label="Skor" k="skor" sort={sort} onSort={urut} />
                {KOMPONEN_KEYS.map((k) => (
                  <SortTh key={k} label={KOMPONEN_PENDEK[k]} k={k} sort={sort} onSort={urut} sub={`${KOMPONEN[k].bobot}%`} />
                ))}
                <SortTh label="Hari" k="hariAktif" sort={sort} onSort={urut} align="right" />
                <SortTh label="Pasien" k="pasien" sort={sort} onSort={urut} align="right" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {tampil.map((it) => (
                <tr
                  key={it.id}
                  onClick={() => onOpen(it)}
                  className={cn("cursor-pointer transition-colors hover:bg-surface-2/50", !it.dinilai && "text-fg-muted")}
                >
                  <td className="px-4 py-2.5 text-xs font-semibold tabular text-fg-muted">{it.peringkat ?? "—"}</td>
                  <td className="px-2 py-2.5">
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onOpen(it); }}
                      className="flex items-center gap-2.5 rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
                    >
                      <PetugasAvatar nama={it.nama} profesi={it.profesi} />
                      <span className="min-w-0">
                        <span className="block max-w-52 truncate font-medium text-fg">{it.nama ?? `#${it.id}`}</span>
                        <span className="block max-w-52 truncate font-mono text-[10px] text-fg-subtle">{it.login ?? "—"}</span>
                        {it.ruangTugas.length > 0 && (
                          <span className="mt-0.5 flex max-w-52 items-center gap-1 text-[10px] text-fg-muted" title={it.ruangTugas.join(", ")}>
                            <MapPin className="size-3 shrink-0 text-teal" aria-hidden />
                            <span className="sr-only">Bertugas di </span>
                            <span className="truncate">{it.ruangTugas.join(", ")}</span>
                          </span>
                        )}
                      </span>
                    </button>
                  </td>
                  <td className="px-2 py-2.5">
                    {it.dinilai ? (
                      <SkorPill skor={it.skor} band={it.band} size="sm" />
                    ) : tanpaInput(it) ? (
                      <>
                        <Badge variant="warning">{it.alasan}</Badge>
                        {it.inputLokasiLain > 0 && (
                          <span className="mt-1 block text-[11px]">{formatNumber(it.inputLokasiLain)} input di lokasi lain</span>
                        )}
                      </>
                    ) : (
                      <span className="text-[11px]">{it.alasan}</span>
                    )}
                  </td>
                  {KOMPONEN_KEYS.map((k) => (
                    <td key={k} className="w-28 px-2 py-2.5">
                      <span className="block text-xs tabular text-fg">{nilaiRingkas(k, it)}</span>
                      <SkorBar skor={it.komponen[k].skor} className="mt-1" />
                      <span className="sr-only">skor komponen {it.komponen[k].skor ?? "tidak berlaku"}</span>
                    </td>
                  ))}
                  <td className="px-2 py-2.5 text-right text-xs tabular">{formatNumber(it.hariAktif)}</td>
                  <td className="px-4 py-2.5 text-right text-xs tabular">{formatNumber(it.pasien)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-col items-center justify-between gap-3 border-t border-border px-4 py-3 sm:flex-row">
        <p className="text-xs text-fg-muted">
          <b className="tabular text-fg">{formatNumber(rows.length)}</b> petugas · batang = skor komponen (0–100), angka = besaran yang dinilai
        </p>
        <NumberedPagination
          page={hal}
          totalPages={totalPages}
          onPageChange={(p) => {
            setPage(p);
            topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
        />
      </div>
    </Card>
  );
}

function SortTh({
  label,
  k,
  sort,
  onSort,
  sub,
  align,
}: {
  label: string;
  k: SortKey;
  sort: Sort;
  onSort: (k: SortKey) => void;
  sub?: string;
  align?: "right";
}) {
  const on = sort.key === k;
  const Arrow = sort.dir === "desc" ? ArrowDown : ArrowUp;
  return (
    <th scope="col" aria-sort={on ? (sort.dir === "desc" ? "descending" : "ascending") : "none"} className={cn("px-2 py-2", align === "right" && "text-right")}>
      <button
        type="button"
        onClick={() => onSort(k)}
        className={cn(
          "inline-flex flex-col gap-0.5 rounded whitespace-nowrap uppercase hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring",
          align === "right" ? "items-end" : "items-start",
          on && "text-fg",
        )}
      >
        <span className="inline-flex items-center gap-1">
          {label}
          {on && <Arrow className="size-3" aria-hidden />}
        </span>
        {sub && <span className="font-normal normal-case text-fg-subtle">bobot {sub}</span>}
      </button>
    </th>
  );
}

/* ------------------------------------------------------------------ rumus */

function RumusSkor({ onClose }: { onClose: () => void }) {
  return (
    <Card className="relative p-4">
      <button
        type="button"
        onClick={onClose}
        aria-label="Tutup penjelasan"
        className="absolute top-3 right-3 rounded-md p-1 text-fg-subtle hover:bg-surface-2 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
      >
        <X className="size-4" />
      </button>
      <h3 className="text-sm font-semibold text-fg">Cara skor dihitung</h3>
      <p className="mt-1 max-w-3xl text-xs text-fg-muted">
        Skor adalah <b className="text-fg">alat bantu</b> penilaian, bukan keputusan otomatis. Semua angka berasal dari data aktual SIMGOS (kolom
        penginput <span className="font-mono">OLEH</span>) dan dapat ditelusuri sampai ke record lewat profil petugas.
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {KOMPONEN_KEYS.map((k) => (
          <div key={k} className="rounded-[var(--radius-md)] border border-border bg-surface-2/40 p-3">
            <p className="flex items-baseline justify-between gap-2 text-xs font-semibold text-fg">
              {KOMPONEN[k].label} <span className="tabular text-brand">{KOMPONEN[k].bobot}%</span>
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-fg-muted">{KOMPONEN[k].rumus}</p>
          </div>
        ))}
      </div>
      <ul className="mt-3 list-disc space-y-1 pl-4 text-[11px] leading-relaxed text-fg-muted">
        <li>
          <b className="text-fg">Skor</b> = Σ (bobot × nilai komponen) ÷ Σ bobot komponen yang berlaku. Komponen yang tidak berlaku tidak menghukum.
        </li>
        <li>
          Dinilai bila aktif ≥ {SKOR_SYARAT.hariAktifMin} hari dinas dan ≥ {SKOR_SYARAT.inputMin} input klinis. Pembanding = rekan seprofesi pada
          rentang & lokasi yang sama. Hari dinas dimulai 07.00.
        </li>
        <li>Pita: {BAND_TEKS}.</li>
        <li>
          Petugas yang ditugaskan di lokasi terpilih (data Perawat Ruangan SIMGOS) tetap tampil walau belum menginput. Mereka tidak diberi skor
          dan tidak memengaruhi skor rekannya.
        </li>
        <li>
          Integritas hanya menilai pembatalan (maks. penalti pada {INTEGRITAS_BATAS * 100}%). Nilai TTV tak wajar (mis. suhu 362) ditampilkan sebagai
          temuan, tidak mengurangi skor — polanya sistemik (± 47% TTV).
        </li>
        <li>
          <b className="text-fg">Item tarif</b> pada Tindakan tidak dihitung: {TINDAKAN_TARIF.map((t) => t.label.toLowerCase()).join(", ")}.
        </li>
      </ul>
    </Card>
  );
}

/* --------------------------------------------------------------- skeleton */

function BoardSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="flex gap-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-8 w-28 rounded-full" />)}</div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-[var(--radius-md)]" />)}</div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">{Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-72 rounded-[var(--radius-lg)]" />)}</div>
      <Skeleton className="h-96 rounded-[var(--radius-lg)]" />
    </div>
  );
}
