"use client";

import { useRouter } from "next/navigation";
import { CalendarCog } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { apiPatch } from "@/lib/api-client";
import { uraiTanggal } from "@/server/modules/komite-keperawatan/komkep.impor";
import { TANGGAL_RAPAT_AWAL } from "@/server/modules/komite-keperawatan/komkep.rapat.constants";
import { isianRapat, labelNilaiRapat, type IsianRapat } from "@/server/modules/komite-keperawatan/komkep.rapat.isian";
import type { RapatTampil } from "@/server/modules/komite-keperawatan/komkep.rapat.service";
import { DialogIsian } from "../isian/DialogIsian";
import { KolomParagraf } from "../isian/Kolom";
import { useIsian } from "../isian/useIsian";
import { KolomJadwalRapat } from "./KolomJadwalRapat";
import { API_RAPAT } from "./tampilan";

/** Mengubah jadwal satu rapat; memindahkan tanggalnya wajib beralasan. */
export function RapatUbahDialog({ rapat: r, disiplin, onTutup }: { rapat: RapatTampil; disiplin: boolean; onTutup: () => void }) {
  const toast = useToast();
  const router = useRouter();
  const f = useIsian<IsianRapat & { alasan: string }>({
    awal: { ...isianRapat(r), alasan: "" },
    versi: r.versi,
    teksNilai: labelNilaiRapat,
    kirim: async (nilai, versi) => {
      const { berubah } = await apiPatch<{ berubah: boolean }>(`${API_RAPAT}/${r.id}`, { ...nilai, versi });
      toast.success(berubah ? "Jadwal rapat disimpan" : "Tidak ada yang diubah");
      router.refresh();
      onTutup();
    },
  });
  const tanggal = uraiTanggal(f.nilai.tanggal.trim());
  const pindah = tanggal !== null && tanggal !== r.tanggal;
  return (
    <DialogIsian f={f} judul="Ubah jadwal rapat" ikon={CalendarCog} labelSimpan="Simpan" fokus="judul" onTutup={onTutup} className="tema-netral sm:max-w-2xl">
      <KolomJadwalRapat
        f={f}
        disiplin={disiplin}
        tempat={[]}
        pimpinan={r.peserta.map((p) => p.nama)}
        batas={{ dari: TANGGAL_RAPAT_AWAL, sampai: `${Number(r.hariIni.slice(0, 4)) + 1}-12-31` }}
      />
      {(pindah || f.galat.alasan) && (
        <KolomParagraf f={f} kolom="alasan" label="Alasan memindahkan tanggal" wajib petunjuk="Tanggal lama dan alasannya tersimpan di riwayat." />
      )}
    </DialogIsian>
  );
}
