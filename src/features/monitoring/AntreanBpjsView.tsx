"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Clock,
  Database,
  Loader,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { InputWithIcon, Label } from "@/components/ui/Field";
import { DatePicker } from "@/components/ui/DatePicker";
import { Select, type SelectOption } from "@/components/ui/Select";
import { StatCard } from "@/components/ui/StatCard";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { Pagination } from "@/components/ui/Pagination";
import { EmptyState, ErrorState } from "@/components/feedback/States";
import { cn } from "@/lib/cn";
import { useDebounce } from "@/lib/useDebounce";
import { useAsyncData } from "@/lib/useAsyncData";
import { formatDate, formatJam, toLocalDateInput } from "@/lib/format";
import {
  ANTREAN_STATUS_LABEL,
  type AntreanBpjs,
  type AntreanStatus,
  type TaskId,
} from "@/lib/types";
import { completedCount, type AntreanResult } from "@/lib/antrean-core";
import { TaskTracker } from "./TaskTracker";
import { TaskTimeline } from "./TaskTimeline";
import { EditTaskDialog, type EditTarget } from "./EditTaskDialog";
import { SesuaikanBulkDialog } from "./SesuaikanBulkDialog";
import { RiwayatSnapshotDialog } from "./RiwayatSnapshotDialog";

const STATUS_TONE: Record<AntreanStatus, "success" | "accent" | "danger"> = {
  SELESAI: "success",
  BERLANGSUNG: "accent",
  TERLAMBAT: "danger",
};

const STATUS_OPTIONS: SelectOption[] = [
  { value: "ALL", label: "Semua status" },
  { value: "BERLANGSUNG", label: "Berlangsung" },
  { value: "TERLAMBAT", label: "Terlambat" },
  { value: "SELESAI", label: "Selesai" },
];

type AntreanFilterState = {
  tanggal: string;
  search: string;
  poli: string;
  status: AntreanStatus | "ALL";
  page: number;
  pageSize: number;
};

async function fetchAntrean(f: AntreanFilterState): Promise<AntreanResult> {
  const p = new URLSearchParams({ tanggal: f.tanggal });
  if (f.search) p.set("search", f.search);
  if (f.poli !== "ALL") p.set("poli", f.poli);
  if (f.status !== "ALL") p.set("status", f.status);
  p.set("page", String(f.page));
  p.set("pageSize", String(f.pageSize));
  const res = await fetch(`/api/monitoring/antrean-bpjs?${p.toString()}`);
  if (!res.ok) throw new Error("Gagal memuat antrean");
  const json = (await res.json()) as { data: AntreanResult };
  return json.data;
}

/** Task 5 tercatat lebih lambat dari Task 6 (urutan waktu terbalik). */
function isTaskOutOfOrder(a: AntreanBpjs): boolean {
  const t5 = a.tasks[4]?.waktu;
  const t6 = a.tasks[5]?.waktu;
  return !!t5 && !!t6 && new Date(t5) > new Date(t6);
}

export function AntreanBpjsView() {
  const today = useMemo(() => toLocalDateInput(new Date()), []);
  const [tanggal, setTanggal] = useState(today);
  const [searchInput, setSearchInput] = useState("");
  const [poli, setPoli] = useState<string>("ALL");
  const [status, setStatus] = useState<AntreanStatus | "ALL">("ALL");
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  // Koreksi waktu task lokal (mock). Kunci: `${antreanId}:${taskId}` → ISO.
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<EditTarget | null>(null);
  // Koreksi urutan Task 5>Task 6 (menulis ke SIMGOS).
  const [adjustingId, setAdjustingId] = useState<string | null>(null);
  const [adjustError, setAdjustError] = useState<{ id: string; msg: string } | null>(null);
  // Penyesuaian Task ID bulk + riwayat backup.
  const [sesuaikanOpen, setSesuaikanOpen] = useState(false);
  const [riwayatOpen, setRiwayatOpen] = useState(false);

  const search = useDebounce(searchInput, 350);

  const filter = useMemo<AntreanFilterState>(
    () => ({ tanggal, search, poli, status, page, pageSize: 10 }),
    [tanggal, search, poli, status, page],
  );

  const { result, loading, error, reload } = useAsyncData<AntreanResult>(
    () => fetchAntrean(filter),
    [filter],
  );

  const meta = result?.meta ?? null;
  const summary = result?.summary ?? null;
  const poliOptions = useMemo(() => result?.poliOptions ?? [], [result]);
  const updatedAt = result?.updatedAt ?? null;

  // Terapkan koreksi waktu (override) ke data yang ditampilkan.
  const displayData = useMemo(
    () => (result?.data ?? []).map((a) => applyOverrides(a, overrides)),
    [result, overrides],
  );

  // Opsi poli untuk <Select> ter-style: "Semua poli" + poli terpilih (bila di
  // luar daftar) + daftar poli dari hasil.
  const poliSelectOptions = useMemo<SelectOption[]>(() => {
    const opts: SelectOption[] = [{ value: "ALL", label: "Semua poli" }];
    if (poli !== "ALL" && !poliOptions.includes(poli)) opts.push({ value: poli, label: poli });
    for (const p of poliOptions) opts.push({ value: p, label: p });
    return opts;
  }, [poli, poliOptions]);

  // Reset ke halaman 1 (dan tutup baris) saat filter selain page berubah — pola render-phase.
  const filterKey = `${tanggal}|${search}|${poli}|${status}`;
  const [prevKey, setPrevKey] = useState(filterKey);
  if (prevKey !== filterKey) {
    setPrevKey(filterKey);
    setPage(1);
    setExpandedId(null);
  }

  function handleConfirmEdit(iso: string) {
    if (!editing) return;
    setOverrides((o) => ({ ...o, [`${editing.antreanId}:${editing.taskId}`]: iso }));
    setEditing(null);
  }

  async function handleAdjustTask(a: AntreanBpjs) {
    setAdjustingId(a.id);
    setAdjustError(null);
    try {
      const res = await fetch("/api/monitoring/antrean-bpjs/sesuaikan-task", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ antrian: a.id }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setAdjustError({ id: a.id, msg: body?.error?.message ?? "Gagal menyesuaikan task." });
        return;
      }
      reload(); // muat ulang → highlight hilang bila urutan sudah benar
    } catch {
      setAdjustError({ id: a.id, msg: "Tidak dapat terhubung ke server." });
    } finally {
      setAdjustingId(null);
    }
  }

  const hasFilter =
    tanggal !== today || !!search || poli !== "ALL" || status !== "ALL";

  function resetFilters() {
    setTanggal(today);
    setSearchInput("");
    setPoli("ALL");
    setStatus("ALL");
  }

  return (
    <div className="space-y-5">
      {/* Bar status */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-fg-muted">
          <Clock className="size-4" />
          {updatedAt ? (
            <span className="tabular">Diperbarui pukul {formatJam(updatedAt)}</span>
          ) : (
            <span>Memuat…</span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={<Database className="size-4" />}
            onClick={() => setRiwayatOpen(true)}
          >
            Riwayat Backup
          </Button>
          <Button
            variant="secondary"
            size="sm"
            icon={<SlidersHorizontal className="size-4" />}
            onClick={() => setSesuaikanOpen(true)}
          >
            Penyesuaian Task ID
          </Button>
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw className={cn("size-4", loading && "animate-spin")} />}
            onClick={() => reload()}
          >
            Refresh
          </Button>
        </div>
      </div>

      {/* Ringkasan */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total Antrean" value={summary?.total ?? 0} icon={Users} tone="brand" loading={loading} />
        <StatCard label="Selesai (T7)" value={summary?.selesai ?? 0} icon={CheckCircle2} tone="success" loading={loading} />
        <StatCard label="Berlangsung" value={summary?.berlangsung ?? 0} icon={Loader} tone="accent" loading={loading} />
        <StatCard label="Terlambat" value={summary?.terlambat ?? 0} icon={AlertTriangle} tone="danger" loading={loading} />
      </div>

      {/* Filter */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <Label htmlFor="tanggal">Tanggal</Label>
            <DatePicker
              id="tanggal"
              value={tanggal}
              max={today}
              clearable={false}
              onChange={setTanggal}
            />
          </div>
          <div className="lg:col-span-2">
            <Label htmlFor="cari">Cari</Label>
            <InputWithIcon
              id="cari"
              icon={<Search className="size-4" />}
              placeholder="Nama / No. antrean / Kode booking / No. kartu"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="poli">Poli</Label>
            <Select id="poli" value={poli} onChange={setPoli} options={poliSelectOptions} />
          </div>
          <div>
            <Label htmlFor="status">Status</Label>
            <Select
              id="status"
              value={status}
              onChange={(v) => setStatus(v as AntreanStatus | "ALL")}
              options={STATUS_OPTIONS}
            />
          </div>
        </div>

        {/* Chip filter aktif */}
        {hasFilter && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {tanggal !== today && (
              <FilterChip
                label={`Tanggal: ${formatDate(tanggal)}`}
                onClear={() => setTanggal(today)}
              />
            )}
            {poli !== "ALL" && <FilterChip label={poli} onClear={() => setPoli("ALL")} />}
            {status !== "ALL" && <FilterChip label={ANTREAN_STATUS_LABEL[status]} onClear={() => setStatus("ALL")} />}
            {!!search && <FilterChip label={`"${search}"`} onClear={() => setSearchInput("")} />}
            <Button variant="ghost" size="sm" icon={<RotateCcw className="size-4" />} onClick={resetFilters}>
              Reset
            </Button>
          </div>
        )}
      </Card>

      {/* Tabel antrean */}
      <Card className="overflow-hidden">
        <CardHeader
          title="Daftar Antrean"
          subtitle={!loading && meta ? `${meta.total} antrean pada tanggal terpilih` : undefined}
        />
        {loading ? (
          <TableSkeleton rows={8} cols={5} />
        ) : error ? (
          <ErrorState onRetry={reload} />
        ) : displayData.length === 0 ? (
          <EmptyState title="Tidak ada antrean" description="Tidak ada antrean yang cocok dengan filter." />
        ) : (
          <>
            <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead className="bg-surface-2/60">
                <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-fg-muted">
                  <th className="px-4 py-3">No. Antrean</th>
                  <th className="px-4 py-3">Pasien</th>
                  <th className="px-4 py-3">Poli / Dokter</th>
                  <th className="px-4 py-3">Progres Task 1–7</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="w-10 px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {displayData.map((a) => (
                  <AntreanRow
                    key={a.id}
                    antrean={a}
                    expanded={expandedId === a.id}
                    onToggle={() => setExpandedId((cur) => (cur === a.id ? null : a.id))}
                    onEditTask={(taskId) => {
                      const task = a.tasks.find((t) => t.taskId === taskId);
                      setEditing({
                        antreanId: a.id,
                        namaPasien: a.namaPasien,
                        noAntrean: a.noAntrean,
                        tanggal: a.tanggal,
                        taskId,
                        currentWaktu: task?.waktu ?? null,
                      });
                    }}
                    outOfOrder={isTaskOutOfOrder(a)}
                    adjusting={adjustingId === a.id}
                    adjustError={adjustError?.id === a.id ? adjustError.msg : null}
                    onAdjust={() => handleAdjustTask(a)}
                  />
                ))}
              </tbody>
            </table>
            </div>
            {meta && <Pagination meta={meta} onPageChange={setPage} />}
          </>
        )}
      </Card>

      <EditTaskDialog
        target={editing}
        onConfirm={handleConfirmEdit}
        onCancel={() => setEditing(null)}
      />

      <SesuaikanBulkDialog
        open={sesuaikanOpen}
        tanggal={tanggal}
        onClose={() => setSesuaikanOpen(false)}
        onApplied={() => reload()}
      />
      <RiwayatSnapshotDialog
        open={riwayatOpen}
        onClose={() => setRiwayatOpen(false)}
        onRestored={() => reload()}
      />
    </div>
  );
}

/** Terapkan koreksi waktu lokal ke satu antrean & hitung ulang tahap/status. */
function applyOverrides(
  a: AntreanBpjs,
  overrides: Record<string, string>,
): AntreanBpjs {
  const hit = a.tasks.some((t) => `${a.id}:${t.taskId}` in overrides);
  if (!hit) return a;

  const tasks = a.tasks.map((t) => {
    const key = `${a.id}:${t.taskId}`;
    return key in overrides ? { ...t, waktu: overrides[key] } : t;
  });

  const firstNull = tasks.findIndex((t) => !t.waktu);
  const currentTaskId = (firstNull === -1 ? null : firstNull + 1) as TaskId | null;
  const status: AntreanStatus =
    firstNull === -1
      ? "SELESAI"
      : a.status === "SELESAI"
        ? "BERLANGSUNG"
        : a.status;

  return { ...a, tasks, currentTaskId, status };
}

function AntreanRow({
  antrean,
  expanded,
  onToggle,
  onEditTask,
  outOfOrder,
  adjusting,
  adjustError,
  onAdjust,
}: {
  antrean: AntreanBpjs;
  expanded: boolean;
  onToggle: () => void;
  onEditTask: (taskId: TaskId) => void;
  outOfOrder: boolean;
  adjusting: boolean;
  adjustError: string | null;
  onAdjust: () => void;
}) {
  const done = completedCount(antrean);
  return (
    <>
      <tr
        onClick={onToggle}
        className={cn(
          "cursor-pointer border-b border-border transition-colors",
          !outOfOrder && "hover:bg-surface-2/50",
          !outOfOrder && expanded && "bg-surface-2/40",
          outOfOrder && "bg-warning-soft hover:bg-warning-soft/70",
        )}
      >
        <td className="px-4 py-3">
          <span className="font-semibold text-fg tabular">{antrean.noAntrean}</span>
          <span className="mt-0.5 block font-mono text-[11px] text-fg-subtle">{antrean.kodeBooking}</span>
        </td>
        <td className="px-4 py-3">
          <span className="font-medium text-fg">{antrean.namaPasien}</span>
          <span className="mt-0.5 block text-xs text-fg-muted tabular">{antrean.noKartu}</span>
        </td>
        <td className="px-4 py-3">
          <span className="text-fg">{antrean.poli}</span>
          <span className="mt-0.5 block text-xs text-fg-muted">{antrean.dokter}</span>
        </td>
        <td className="px-4 py-3">
          <div className="flex items-center gap-3">
            <TaskTracker antrean={antrean} />
            <span className="text-xs text-fg-muted tabular">{done}/7</span>
          </div>
          {outOfOrder && (
            <div className="mt-2" onClick={(e) => e.stopPropagation()}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-warning">
                  <AlertTriangle className="size-3" /> T5 mendahului T6
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={adjusting}
                  icon={<Wrench className="size-3.5" />}
                  onClick={onAdjust}
                  className="h-7 gap-1.5 px-2.5 text-[12px]"
                >
                  Sesuaikan Task
                </Button>
              </div>
              {adjustError && <p className="mt-1 text-[11px] text-danger">{adjustError}</p>}
            </div>
          )}
        </td>
        <td className="px-4 py-3">
          <Badge tone={STATUS_TONE[antrean.status]} dot>
            {ANTREAN_STATUS_LABEL[antrean.status]}
          </Badge>
        </td>
        <td className="px-4 py-3 text-fg-subtle">
          <ChevronDown className={cn("size-4 transition-transform", expanded && "rotate-180")} />
        </td>
      </tr>
      {expanded && (
          <tr>
            <td colSpan={6} className="border-b border-border bg-surface-2/20 p-0">
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="overflow-hidden"
              >
                <div className="grid grid-cols-1 gap-6 p-5 lg:grid-cols-[1fr_1.4fr]">
                  {/* Info booking */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-fg-muted">Detail Antrean</h4>
                    <dl className="space-y-2 text-sm">
                      <InfoRow label="Kode Booking" value={<span className="font-mono">{antrean.kodeBooking}</span>} />
                      <InfoRow label="No. Antrean" value={antrean.noAntrean} />
                      <InfoRow label="No. Kartu BPJS" value={<span className="tabular">{antrean.noKartu}</span>} />
                      <InfoRow label="Poli" value={antrean.poli} />
                      <InfoRow label="Dokter" value={antrean.dokter} />
                      <InfoRow
                        label="Status"
                        value={
                          <Badge tone={STATUS_TONE[antrean.status]} dot>
                            {ANTREAN_STATUS_LABEL[antrean.status]}
                          </Badge>
                        }
                      />
                    </dl>
                  </div>
                  {/* Timeline task */}
                  <div>
                    <h4 className="mb-3 text-xs font-semibold uppercase tracking-wide text-fg-muted">
                      Riwayat Task (dikirim ke BPJS)
                    </h4>
                    <TaskTimeline antrean={antrean} onEditTask={onEditTask} />
                  </div>
                </div>
              </motion.div>
            </td>
          </tr>
        )}
    </>
  );
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-fg-muted">{label}</dt>
      <dd className="text-right font-medium text-fg">{value}</dd>
    </div>
  );
}

function FilterChip({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 text-xs font-medium text-brand-soft-fg">
      {label}
      <button onClick={onClear} className="rounded-full hover:bg-brand/20" aria-label={`Hapus filter ${label}`}>
        <X className="size-3" />
      </button>
    </span>
  );
}
