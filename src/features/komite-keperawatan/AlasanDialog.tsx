"use client";

import type { ReactNode } from "react";
import { apiPost } from "@/lib/api-client";
import { DialogIsian } from "./isian/DialogIsian";
import { KolomParagraf } from "./isian/Kolom";
import { useIsian } from "./isian/useIsian";

/** Menghapus atau membatalkan: alasannya wajib dan masuk riwayat. */
export function AlasanDialog({
  judul,
  keterangan,
  label,
  url,
  versi,
  onSelesai,
  onTutup,
}: {
  judul: string;
  keterangan: ReactNode;
  /** Kata kerja tombolnya. */
  label: string;
  url: string;
  /** Tanpa versi: yang dihapus tidak bisa berubah isi (berkas). */
  versi?: number;
  onSelesai: () => void;
  onTutup: () => void;
}) {
  const f = useIsian({
    awal: { alasan: "" },
    versi,
    kirim: async ({ alasan }, v) => {
      await apiPost(url, versi === undefined ? { alasan } : { alasan, versi: v });
      onSelesai();
    },
  });
  return (
    <DialogIsian f={f} judul={judul} keterangan={keterangan} labelSimpan={label} bahaya onTutup={onTutup} className="sm:max-w-md">
      <KolomParagraf f={f} kolom="alasan" label="Alasan" wajib petunjuk="Tercatat di riwayat perubahan." />
    </DialogIsian>
  );
}
