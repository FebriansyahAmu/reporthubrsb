"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { alasanCukup, KolomAlasan } from "@/features/form-rm/isian/KolomAlasan";
import { ALASAN_TIDAK_TERDAFTAR, ringkasSementara } from "@/features/form-rm/sementara";
import { ApiError, apiPost, pesanGalat } from "@/lib/api-client";
import { formatDateTime } from "@/lib/format";
import type { IsianBelumTertaut } from "@/server/modules/form-rm/isian.types";

/**
 * Hapus triase yang belum tertaut dari daftar. Di server = BATALKAN: rekam medis
 * tak dihapus permanen, isinya tetap di Riwayat Pengisian beserta alasan & pelaku.
 * `rev` dari daftar → bila triase sudah disimpan / ditautkan petugas lain: 409.
 */
export function HapusTriaseDialog({
  item,
  onTutup,
  onTerhapus,
  onBerubah,
}: {
  item: IsianBelumTertaut;
  onTutup: () => void;
  onTerhapus: () => void;
  /** Triase berubah sejak daftar dimuat: tutup & muat ulang, petugas memeriksa lagi. */
  onBerubah: () => void;
}) {
  const toast = useToast();
  const [alasan, setAlasan] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  async function hapus() {
    if (!alasanCukup(alasan) || sibuk) return;
    setSibuk(true);
    setGalat(null);
    try {
      await apiPost(`/api/form-rm/isian/${item.id}/aksi`, { aksi: "BATALKAN", rev: item.rev, alasan: alasan.trim() });
      toast.success("Triase dihapus dari daftar", "Catatannya tetap ada di Riwayat Pengisian.");
      onTerhapus();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        toast.error("Triase belum dihapus", "Triase ini baru saja diubah petugas lain. Periksa isinya lebih dulu.");
        onBerubah();
        return;
      }
      setGalat(pesanGalat(e));
      setSibuk(false);
    }
  }

  return (
    <Modal
      open
      onClose={onTutup}
      dismissible={!sibuk}
      title="Hapus triase?"
      description="Triase hilang dari daftar ini dan tidak bisa diubah atau ditautkan lagi. Catatannya tetap tersimpan di Riwayat Pengisian dengan status Batal."
      icon={<Trash2 className="mt-0.5 size-4 text-danger" />}
      footer={
        <>
          <Button variant="secondary" onClick={onTutup} disabled={sibuk}>
            Kembali
          </Button>
          <Button variant="danger" onClick={hapus} disabled={!alasanCukup(alasan)} loading={sibuk}>
            Hapus triase
          </Button>
        </>
      }
    >
      <div className="mb-4 rounded-[var(--radius-md)] border border-border bg-surface-2/60 px-3 py-2 text-sm">
        <p className="font-semibold text-fg">{ringkasSementara(item)}</p>
        <p className="text-xs text-fg-muted">
          Dibuat {formatDateTime(item.dibuatAt)} oleh {item.milikSaya ? "Anda" : "petugas lain"}
        </p>
        {item.ciri && <p className="mt-0.5 text-xs text-fg-muted">{item.ciri}</p>}
      </div>
      <KolomAlasan nilai={alasan} onUbah={setAlasan} pilihan={ALASAN_TIDAK_TERDAFTAR} placeholder="Tulis alasan lain" />
      {galat && (
        <p role="alert" className="mt-2 text-xs text-danger">
          {galat}
        </p>
      )}
    </Modal>
  );
}
