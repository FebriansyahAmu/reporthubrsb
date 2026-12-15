"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Unlink } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/shadcn/dialog";
import { Textarea } from "@/components/shadcn/textarea";
import { useToast } from "@/components/ui/Toast";
import { apiPost, pesanGalat } from "@/lib/api-client";

const ALASAN_MIN = 10;
const ALASAN_MAKS = 500;

/**
 * Lepas tautan episode IGD → rawat inap (pengelola RM; PRD Berlanjut §5.5).
 * Isian tidak berubah; baris tautan dicatat dilepas beserta alasannya. Setelah
 * dilepas, petugas RI ditanya lagi saat membuka form berlanjut.
 */
export function LepasTautanButton({ id, terpisah }: { id: string; terpisah: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [buka, setBuka] = useState(false);
  const [alasan, setAlasan] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const cukup = alasan.trim().length >= ALASAN_MIN;
  const judul = terpisah ? "Ubah keputusan isian terpisah" : "Lepas tautan ke episode IGD";

  async function kirim() {
    if (!cukup) return;
    setSibuk(true);
    setGalat(null);
    try {
      await apiPost(`/api/form-rm/tautan-episode/${id}/lepas`, { alasan: alasan.trim() });
      setBuka(false);
      toast.success(terpisah ? "Keputusan dibatalkan" : "Tautan dilepas", "Petugas rawat inap akan ditanya lagi saat membuka form.");
      router.refresh();
    } catch (e) {
      setGalat(pesanGalat(e));
    } finally {
      setSibuk(false);
    }
  }

  return (
    <Dialog open={buka} onOpenChange={(o) => !sibuk && setBuka(o)}>
      <DialogTrigger render={<Button variant="outline" size="sm" className="pointer-coarse:h-9" />}>
        <Unlink data-icon="inline-start" aria-hidden />
        {terpisah ? "Ubah keputusan" : "Lepas tautan"}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{judul}</DialogTitle>
          <DialogDescription>Isian tidak berubah. Tautan tetap tercatat sebagai dilepas, beserta alasan dan nama Anda.</DialogDescription>
        </DialogHeader>
        <div>
          <label htmlFor={`alasan-lepas-${id}`} className="mb-1 block text-xs font-medium">
            Alasan (wajib, tercatat)
          </label>
          <Textarea
            id={`alasan-lepas-${id}`}
            maxLength={ALASAN_MAKS}
            value={alasan}
            onChange={(e) => setAlasan(e.target.value)}
            placeholder="Misalnya: kunjungan IGD itu bukan asal rawat inap ini"
            aria-describedby={`hitung-lepas-${id}`}
          />
          <p id={`hitung-lepas-${id}`} className="mt-1 flex justify-between text-xs tabular-nums text-muted-foreground">
            <span>{cukup ? "" : `Minimal ${ALASAN_MIN} karakter`}</span>
            <span>
              {alasan.length}/{ALASAN_MAKS}
            </span>
          </p>
          {galat && (
            <p role="alert" className="mt-2 text-xs text-danger-ink">
              {galat}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button size="sm" variant="outline" onClick={() => setBuka(false)} disabled={sibuk}>
            Kembali
          </Button>
          <Button size="sm" variant="destructive" onClick={kirim} disabled={!cukup || sibuk}>
            {sibuk && <Loader2 data-icon="inline-start" className="animate-spin" aria-hidden />}
            {terpisah ? "Batalkan keputusan" : "Lepas tautan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
