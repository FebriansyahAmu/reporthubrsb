"use client";

import { useRouter } from "next/navigation";
import { BadgeCheck } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { apiPatch, apiPost } from "@/lib/api-client";
import { keTeksTanggal } from "@/server/modules/komite-keperawatan/komkep.isian";
import { isianPenetapan, KOLOM_PENETAPAN, labelNilaiKegiatan, type IsianPenetapan } from "@/server/modules/komite-keperawatan/komkep.proker.isian";
import type { ProkerTampil } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { DialogIsian } from "../isian/DialogIsian";
import { KolomTanggal, KolomTeks } from "../isian/Kolom";
import { useIsian } from "../isian/useIsian";
import { API_PROKER } from "./tampilan";

/** Menetapkan program kerja, atau (`menetapkan` = false) membetulkan target dan tanggal penetapannya. */
export function PenetapanDialog({ data, menetapkan, onTutup }: { data: ProkerTampil; menetapkan: boolean; onTutup: () => void }) {
  const { tahun, hariIni } = data;
  const toast = useToast();
  const router = useRouter();
  const f = useIsian<IsianPenetapan>({
    awal: isianPenetapan(data),
    saran: menetapkan && !data.tanggalPenetapan ? { tanggal: keTeksTanggal(hariIni) } : undefined,
    versi: data.versi,
    teksNilai: labelNilaiKegiatan,
    kirim: async (nilai, versi) => {
      if (menetapkan) {
        await apiPost(`${API_PROKER}/${tahun}/tetapkan`, { ...nilai, versi });
        toast.success(`Program kerja ${tahun} ditetapkan`);
      } else {
        const { berubah } = await apiPatch<{ berubah: boolean }>(`${API_PROKER}/${tahun}`, { ...nilai, versi });
        toast.success(berubah ? "Perubahan disimpan" : "Tidak ada yang diubah");
      }
      router.refresh();
      onTutup();
    },
  });
  const bertanggal = menetapkan || data.ditetapkan !== null;

  return (
    <DialogIsian
      f={f}
      judul={menetapkan ? `Tetapkan program kerja ${tahun}` : bertanggal ? "Ubah tanggal penetapan dan target" : "Ubah target capaian"}
      ikon={BadgeCheck}
      keterangan={
        menetapkan && "Setelah ditetapkan, mengubah kegiatan atau jadwal wajib disertai alasan. Mencatat pelaksanaan dan mengunggah berkas tetap seperti biasa."
      }
      labelSimpan={menetapkan ? "Tetapkan" : "Simpan"}
      fokus={bertanggal ? "tanggal" : "target"}
      onTutup={onTutup}
      className="tema-netral sm:max-w-md"
    >
      {bertanggal && (
        <KolomTanggal
          f={f}
          kolom="tanggal"
          label={KOLOM_PENETAPAN.tanggal}
          wajib
          dari={`${tahun - 1}-01-01`}
          sampai={hariIni < `${tahun}-12-31` ? hariIni : `${tahun}-12-31`}
          petunjuk="Sesuai tanggal pengesahan di dokumennya."
        />
      )}
      <KolomTeks
        f={f}
        kolom="target"
        label={KOLOM_PENETAPAN.target}
        wajib
        inputMode="numeric"
        petunjuk="Bagian program yang harus terlaksana, untuk seluruh komite dan tiap subkomite."
      />
    </DialogIsian>
  );
}
