"use client";

import { useRouter } from "next/navigation";
import { CircleCheckBig } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { apiPatch } from "@/lib/api-client";
import { keTeksTanggal } from "@/server/modules/komite-keperawatan/komkep.isian";
import { isianTindak, KOLOM_TINDAK, labelNilaiRapat, type IsianTindak } from "@/server/modules/komite-keperawatan/komkep.rapat.isian";
import type { TindakTampil } from "@/server/modules/komite-keperawatan/komkep.rapat.service";
import { DialogIsian } from "../isian/DialogIsian";
import { KolomParagraf, KolomTanggal } from "../isian/Kolom";
import { useIsian } from "../isian/useIsian";
import { tanggalPanjang } from "../tampilan";
import { PenanggungJawab } from "./bagian";
import { API_RAPAT } from "./tampilan";

/** Tandai selesai, perbaiki, atau buka lagi satu tindak lanjut. Tidak perlu membuka notula. */
export function TindakDialog({
  tindak: t,
  tanggalRapat,
  hariIni,
  onTutup,
}: {
  tindak: TindakTampil;
  tanggalRapat: string;
  hariIni: string;
  onTutup: () => void;
}) {
  const toast = useToast();
  const router = useRouter();
  const f = useIsian<IsianTindak>({
    awal: isianTindak(t),
    saran: t.selesaiTanggal ? undefined : { selesaiTanggal: keTeksTanggal(hariIni) },
    versi: t.versi,
    teksNilai: labelNilaiRapat,
    kirim: async (nilai, versi) => {
      const { berubah } = await apiPatch<{ berubah: boolean }>(`${API_RAPAT}/tindak/${t.id}`, { ...nilai, versi });
      const selesai = nilai.selesaiTanggal.trim() !== "";
      toast.success(!berubah ? "Tidak ada yang diubah" : !selesai ? "Catatan disimpan" : t.selesaiTanggal ? "Perubahan disimpan" : "Tindak lanjut selesai");
      router.refresh();
      onTutup();
    },
  });
  return (
    <DialogIsian
      f={f}
      judul={t.selesaiTanggal ? "Ubah tindak lanjut" : "Tandai tindak lanjut"}
      ikon={CircleCheckBig}
      labelSimpan="Simpan"
      fokus="catatan"
      onTutup={onTutup}
      className="tema-netral sm:max-w-md"
    >
      <div className="rounded-lg bg-muted px-3 py-2">
        <p className="font-medium wrap-anywhere">{t.uraian}</p>
        <p className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[13px] text-muted-foreground">
          <PenanggungJawab nama={t.pj} />
          <span>Target {tanggalPanjang(t.target)}</span>
        </p>
      </div>
      <KolomTanggal
        f={f}
        kolom="selesaiTanggal"
        label={KOLOM_TINDAK.selesaiTanggal}
        dari={tanggalRapat}
        sampai={hariIni}
        petunjuk="Kosongkan bila belum selesai."
      />
      <KolomParagraf f={f} kolom="catatan" label={KOLOM_TINDAK.catatan} petunjuk="Misalnya hasilnya, atau kendala bila belum selesai." />
    </DialogIsian>
  );
}
