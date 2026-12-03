"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Database, Loader, RotateCcw, Undo2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { EmptyState, ErrorState } from "@/components/feedback/States";
import { formatDateTime } from "@/lib/format";
import type { SnapshotItem } from "@/lib/antrean-sesuai";

async function ambilRiwayat(): Promise<SnapshotItem[]> {
  const res = await fetch("/api/monitoring/antrean-bpjs/snapshot");
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.error?.message ?? "Gagal memuat riwayat backup.");
  return json.data as SnapshotItem[];
}

/**
 * Dialog "Riwayat Backup" — daftar sesi penyesuaian + pemulihan (rollback).
 * Rollback meminta konfirmasi dua langkah; fokus awal konfirmasi ke tombol aman.
 */
export function RiwayatSnapshotDialog({
  open,
  onClose,
  onRestored,
}: {
  open: boolean;
  onClose: () => void;
  onRestored: () => void;
}) {
  const [data, setData] = useState<SnapshotItem[] | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [konfirmasiId, setKonfirmasiId] = useState<string | null>(null);
  const [memulihkanId, setMemulihkanId] = useState<string | null>(null);
  const [galatBaris, setGalatBaris] = useState<{ id: string; msg: string } | null>(null);
  const batalRef = useRef<HTMLButtonElement>(null);

  const muat = useCallback(async () => {
    // Reset (dalam fungsi, bukan body effect) lalu tarik riwayat.
    setLoading(true);
    setGalat(null);
    setKonfirmasiId(null);
    setGalatBaris(null);
    try {
      setData(await ambilRiwayat());
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Gagal memuat riwayat.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading state fetch memang perlu di sini
    if (open) void muat();
  }, [open, muat]);

  // Fokus ke tombol aman saat baris konfirmasi muncul.
  useEffect(() => {
    if (konfirmasiId) batalRef.current?.focus();
  }, [konfirmasiId]);

  async function pulihkan(id: string) {
    setMemulihkanId(id);
    setGalatBaris(null);
    try {
      const res = await fetch("/api/monitoring/antrean-bpjs/snapshot/pulihkan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ snapshotId: id }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message ?? "Gagal memulihkan.");
      setKonfirmasiId(null);
      onRestored(); // muat ulang tabel induk
      await muat(); // segarkan status baris
    } catch (e) {
      setGalatBaris({ id, msg: e instanceof Error ? e.message : "Gagal memulihkan." });
    } finally {
      setMemulihkanId(null);
    }
  }

  return (
    <Modal
      open={open}
      onClose={memulihkanId ? () => {} : onClose}
      dismissible={!memulihkanId}
      size="lg"
      title="Riwayat Backup Penyesuaian"
      description="Setiap penyesuaian mengarsipkan waktu task asli — pulihkan untuk mengembalikan ke nilai semula."
      icon={
        <div className="flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-brand-soft text-brand">
          <Database className="size-4" />
        </div>
      }
      footer={
        <Button variant="secondary" size="sm" onClick={onClose} disabled={!!memulihkanId}>
          Tutup
        </Button>
      }
    >
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-fg-muted">
          <Loader className="size-4 animate-spin" /> Memuat riwayat…
        </div>
      ) : galat ? (
        <ErrorState onRetry={muat} description={galat} />
      ) : !data || data.length === 0 ? (
        <EmptyState title="Belum ada backup" description="Belum ada sesi penyesuaian task yang tercatat." />
      ) : (
        <div className="max-h-[52vh] space-y-2 overflow-y-auto pr-1">
          {data.map((s) => {
            const aktif = s.status === "AKTIF";
            const konfirmasi = konfirmasiId === s.id;
            const sedang = memulihkanId === s.id;
            return (
              <div
                key={s.id}
                className="rounded-[var(--radius-md)] border border-border bg-surface-2/30 px-3 py-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-fg tabular">{formatDateTime(s.createdAt)}</span>
                      <Badge tone={aktif ? "success" : "neutral"} dot>
                        {aktif ? "Aktif" : "Dipulihkan"}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-fg-muted">
                      Kunjungan {s.tanggalKunjungan} · {s.totalAntrean} antrean · {s.totalBaris} baris
                      {s.dibuatOlehNama ? ` · oleh ${s.dibuatOlehNama}` : ""}
                    </p>
                    {!aktif && s.dipulihkanPada && (
                      <p className="mt-0.5 text-[11px] text-fg-subtle">
                        Dipulihkan {formatDateTime(s.dipulihkanPada)}
                        {s.dipulihkanOlehNama ? ` oleh ${s.dipulihkanOlehNama}` : ""}
                      </p>
                    )}
                  </div>

                  {aktif && !konfirmasi && (
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<RotateCcw className="size-3.5" />}
                      onClick={() => setKonfirmasiId(s.id)}
                      className="h-8"
                    >
                      Pulihkan
                    </Button>
                  )}
                </div>

                {/* Konfirmasi dua-langkah (tombol aman diprioritaskan & difokus) */}
                {konfirmasi && (
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-warning/30 bg-warning-soft px-2.5 py-2">
                    <span className="flex items-center gap-1.5 text-xs text-warning">
                      <Undo2 className="size-3.5" />
                      Kembalikan {s.totalBaris} waktu task ke nilai semula?
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        ref={batalRef}
                        variant="ghost"
                        size="sm"
                        className="h-7"
                        onClick={() => setKonfirmasiId(null)}
                        disabled={sedang}
                      >
                        Batal
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        className="h-7"
                        loading={sedang}
                        onClick={() => pulihkan(s.id)}
                      >
                        Ya, pulihkan
                      </Button>
                    </div>
                  </div>
                )}
                {galatBaris?.id === s.id && <p className="mt-1.5 text-[11px] text-danger">{galatBaris.msg}</p>}
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
