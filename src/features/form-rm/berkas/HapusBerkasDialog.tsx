"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/shadcn/dialog";
import { useToast } from "@/components/ui/Toast";
import { alasanCukup, KolomAlasan } from "@/features/form-rm/isian/KolomAlasan";
import { apiPost, pesanGalat } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
import { ALASAN_HAPUS_BERKAS, labelJenis, type BerkasPenunjang } from "./berkas";

/** Hapus berkas dari pasien. Server hanya menandainya; berkas & alasannya tetap tersimpan sebagai jejak. */
export function HapusBerkasDialog({
  berkas,
  onTutup,
  onTerhapus,
}: {
  berkas: BerkasPenunjang;
  onTutup: () => void;
  onTerhapus: () => void;
}) {
  const toast = useToast();
  const [alasan, setAlasan] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const nama = `${labelJenis(berkas.jenis)} ${formatDate(berkas.tanggal)}`;

  async function hapus() {
    if (!alasanCukup(alasan) || sibuk) return;
    setSibuk(true);
    setGalat(null);
    try {
      await apiPost(`/api/form-rm/berkas/${berkas.id}/hapus`, { alasan: alasan.trim() });
      toast.success("Berkas dihapus", nama);
      onTerhapus();
    } catch (e) {
      setGalat(pesanGalat(e));
      setSibuk(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !sibuk && onTutup()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Hapus berkas ini?</DialogTitle>
          <DialogDescription>
            <span className="font-medium text-foreground">
              {nama}
              {berkas.keterangan && `, ${berkas.keterangan}`}
            </span>
            <span className="mt-1 block">
              Berkas tidak bisa dibuka lagi dari halaman pasien. Catatannya tetap disimpan beserta alasan dan nama Anda.
            </span>
          </DialogDescription>
        </DialogHeader>
        <div>
          <KolomAlasan nilai={alasan} onUbah={setAlasan} pilihan={ALASAN_HAPUS_BERKAS} placeholder="Tulis alasan lain" />
          {galat && (
            <p role="alert" className="mt-2 text-xs text-danger-ink">
              {galat}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button size="sm" variant="outline" onClick={onTutup} disabled={sibuk}>
            Batal
          </Button>
          <Button size="sm" variant="destructive" onClick={hapus} disabled={!alasanCukup(alasan) || sibuk}>
            {sibuk && <Loader2 data-icon="inline-start" className="animate-spin" aria-hidden />}
            Hapus berkas
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
