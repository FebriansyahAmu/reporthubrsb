"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  Loader,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { EmptyState, ErrorState } from "@/components/feedback/States";
import { formatDate, formatDurasi } from "@/lib/format";
import type { AlasanSesuai, SesuaiApplyResult, SesuaiPreview } from "@/lib/antrean-sesuai";

const ALASAN_TONE: Record<AlasanSesuai, "danger" | "warning" | "accent"> = {
  TERBALIK: "danger",
  TERLALU_LAMA: "warning",
  TERLALU_CEPAT: "accent",
};
const ALASAN_SINGKAT: Record<AlasanSesuai, string> = {
  TERBALIK: "Terbalik",
  TERLALU_LAMA: "> 2 jam",
  TERLALU_CEPAT: "< 30 mnt",
};

type Fase = "muat" | "galat" | "pratinjau" | "selesai";

async function postSesuai(tanggal: string, mode: "pratinjau" | "terapkan") {
  const res = await fetch("/api/monitoring/antrean-bpjs/sesuaikan-bulk", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tanggal, mode }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.error?.message ?? "Gagal memproses penyesuaian.");
  return json.data;
}

/**
 * Dialog "Penyesuaian Task ID" — meninjau antrean tak-wajar untuk satu tanggal,
 * lalu menerapkannya (dengan backup otomatis). Fokus awal diberikan ke tombol
 * AMAN (Batal), bukan aksi tulis, sesuai kaidah konfirmasi destruktif.
 */
export function SesuaikanBulkDialog({
  open,
  tanggal,
  onClose,
  onApplied,
}: {
  open: boolean;
  tanggal: string;
  onClose: () => void;
  onApplied: (r: SesuaiApplyResult) => void;
}) {
  const [fase, setFase] = useState<Fase>("muat");
  const [preview, setPreview] = useState<SesuaiPreview | null>(null);
  const [hasil, setHasil] = useState<SesuaiApplyResult | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [menerapkan, setMenerapkan] = useState(false);
  const batalRef = useRef<HTMLButtonElement>(null);

  const muat = useCallback(async () => {
    // Reset keadaan (di dalam fungsi, bukan body effect) lalu tarik pratinjau.
    setFase("muat");
    setGalat(null);
    setHasil(null);
    setMenerapkan(false);
    try {
      const data = (await postSesuai(tanggal, "pratinjau")) as SesuaiPreview;
      setPreview(data);
      setFase("pratinjau");
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Gagal memuat pratinjau.");
      setFase("galat");
    }
  }, [tanggal]);

  // Muat pratinjau saat dibuka / tanggal berganti (sinkronisasi state fetch —
  // pola sama dengan useAsyncData).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading state fetch memang perlu di sini
    if (open) void muat();
  }, [open, muat]);

  // Fokus ke tombol aman begitu pratinjau siap (kaidah dialog destruktif).
  useEffect(() => {
    if (open && fase === "pratinjau") batalRef.current?.focus();
  }, [open, fase]);

  async function terapkan() {
    setMenerapkan(true);
    setGalat(null);
    try {
      const data = (await postSesuai(tanggal, "terapkan")) as SesuaiApplyResult;
      setHasil(data);
      setFase("selesai");
      onApplied(data); // muat ulang tabel induk di latar
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Gagal menerapkan penyesuaian.");
    } finally {
      setMenerapkan(false);
    }
  }

  const perlu = preview?.totalPerlu ?? 0;
  const kosong = fase === "pratinjau" && perlu === 0;

  const footer =
    fase === "selesai" ? (
      <Button size="sm" onClick={onClose}>
        Selesai
      </Button>
    ) : fase === "pratinjau" ? (
      <>
        <Button ref={batalRef} variant="secondary" size="sm" onClick={onClose} disabled={menerapkan}>
          Batal
        </Button>
        {!kosong && (
          <Button size="sm" loading={menerapkan} icon={<ShieldCheck className="size-4" />} onClick={terapkan}>
            Terapkan &amp; Backup
          </Button>
        )}
      </>
    ) : (
      <Button variant="secondary" size="sm" onClick={onClose}>
        Tutup
      </Button>
    );

  return (
    <Modal
      open={open}
      onClose={menerapkan ? () => {} : onClose}
      dismissible={!menerapkan}
      size="lg"
      title="Penyesuaian Task ID"
      description={`Antrean tidak wajar pada ${formatDate(tanggal)} — jam asli dipertahankan, hanya durasi/urutan dirapikan.`}
      icon={
        <div className="flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-brand-soft text-brand">
          <SlidersHorizontal className="size-4" />
        </div>
      }
      footer={footer}
    >
      {fase === "muat" && (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-fg-muted">
          <Loader className="size-4 animate-spin" /> Menganalisis antrean…
        </div>
      )}

      {fase === "galat" && <ErrorState onRetry={muat} description={galat ?? undefined} />}

      {fase === "pratinjau" && preview && (
        <div className="space-y-4">
          {/* Ringkasan */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <RingkasKotak label="Antrean selesai" nilai={preview.totalSelesai} />
            <RingkasKotak label="Perlu disesuaikan" nilai={preview.totalPerlu} tone="warning" />
            <RingkasKotak label="Baris task ditulis" nilai={preview.totalBaris} />
            <div className="flex flex-col justify-center gap-1 rounded-[var(--radius-md)] border border-border bg-surface-2/40 px-3 py-2">
              {(Object.entries(preview.perAlasan) as [AlasanSesuai, number][])
                .filter(([, n]) => n > 0)
                .map(([a, n]) => (
                  <span key={a} className="flex items-center justify-between text-[11px]">
                    <span className="text-fg-muted">{ALASAN_SINGKAT[a]}</span>
                    <span className="font-semibold tabular text-fg">{n}</span>
                  </span>
                ))}
              {preview.totalPerlu === 0 && <span className="text-[11px] text-fg-subtle">—</span>}
            </div>
          </div>

          {kosong ? (
            <EmptyState
              title="Semua antrean sudah wajar"
              description="Tidak ada antrean selesai dengan durasi di luar 30 menit–2 jam atau task terbalik pada tanggal ini."
            />
          ) : (
            <>
              <div className="max-h-[42vh] overflow-y-auto rounded-[var(--radius-md)] border border-border">
                <table className="w-full border-collapse text-sm">
                  <caption className="sr-only">Daftar antrean yang akan disesuaikan</caption>
                  <thead className="sticky top-0 z-10 bg-surface-2">
                    <tr className="border-b border-border text-left text-[11px] font-semibold uppercase tracking-wide text-fg-muted">
                      <th scope="col" className="px-3 py-2">Pasien / Poli</th>
                      <th scope="col" className="px-3 py-2">Sebab</th>
                      <th scope="col" className="px-3 py-2 text-right">Durasi&nbsp;total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.antrean.map((a) => (
                      <tr key={a.antrian} className="border-b border-border last:border-0">
                        <td className="px-3 py-2">
                          <span className="font-medium text-fg">{a.namaPasien ?? "—"}</span>
                          <span className="mt-0.5 block text-xs text-fg-muted">{a.poli ?? "—"}</span>
                        </td>
                        <td className="px-3 py-2">
                          <Badge tone={ALASAN_TONE[a.alasan]}>{ALASAN_SINGKAT[a.alasan]}</Badge>
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex items-center justify-end gap-1.5 tabular">
                            <span className="text-fg-subtle line-through">{formatDurasi(a.totalLamaMenit)}</span>
                            <ArrowRight className="size-3 shrink-0 text-fg-subtle" />
                            <span className="font-semibold text-fg">{formatDurasi(a.totalBaruMenit)}</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Catatan penulisan */}
              <p className="flex items-start gap-2 rounded-[var(--radius-md)] bg-warning-soft px-3 py-2.5 text-xs text-warning">
                <Database className="mt-0.5 size-4 shrink-0" />
                <span>
                  Menulis ulang kolom waktu task di <strong>SIMGOS (Antrean BPJS)</strong> untuk {preview.totalBaris} baris.
                  Nilai lama <strong>diarsipkan otomatis</strong> sebelum menulis — dapat dipulihkan lewat
                  menu <strong>Riwayat Backup</strong>.
                </span>
              </p>
              {galat && <p className="text-xs text-danger">{galat}</p>}
            </>
          )}
        </div>
      )}

      {fase === "selesai" && hasil && (
        <div className="space-y-4 py-2">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-full bg-success-soft text-success">
              <CheckCircle2 className="size-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-fg">Penyesuaian diterapkan</p>
              <p className="text-xs text-fg-muted">Arsip tersimpan — penyesuaian ini bisa dipulihkan kapan saja.</p>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <RingkasKotak label="Antrean" nilai={hasil.totalAntrean} />
            <RingkasKotak label="Baris diterapkan" nilai={hasil.diterapkan} tone="success" />
            {hasil.dilewati > 0 && <RingkasKotak label="Dilewati (berubah)" nilai={hasil.dilewati} />}
          </dl>
          {hasil.dilewati > 0 && (
            <p className="flex items-start gap-2 text-xs text-fg-muted">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" />
              {hasil.dilewati} baris dilewati karena nilainya sudah berubah sejak pratinjau (terlindung dari saling-timpa).
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}

function RingkasKotak({
  label,
  nilai,
  tone = "default",
}: {
  label: string;
  nilai: number;
  tone?: "default" | "warning" | "success";
}) {
  return (
    <div className="rounded-[var(--radius-md)] border border-border bg-surface-2/40 px-3 py-2">
      <div
        className={
          tone === "warning"
            ? "text-lg font-semibold tabular text-warning"
            : tone === "success"
              ? "text-lg font-semibold tabular text-success"
              : "text-lg font-semibold tabular text-fg"
        }
      >
        {nilai}
      </div>
      <div className="text-[11px] text-fg-muted">{label}</div>
    </div>
  );
}
