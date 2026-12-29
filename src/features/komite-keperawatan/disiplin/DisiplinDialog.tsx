"use client";

import { useRouter } from "next/navigation";
import { Ban, Scale } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { apiPatch, apiPost } from "@/lib/api-client";
import { hentiDari } from "@/server/modules/komite-keperawatan/komkep.disiplin.aturan";
import { BATAS_DISIPLIN, ISIAN_DISIPLIN_KOSONG, SARAN_TINDAKAN, type IsianDisiplin } from "@/server/modules/komite-keperawatan/komkep.disiplin.constants";
import type { TindakanDisiplin } from "@/server/modules/komite-keperawatan/komkep.disiplin.service";
import type { DetailTenaga } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { DialogIsian } from "../isian/DialogIsian";
import { KolomParagraf, KolomSaran } from "../isian/Kolom";
import { useIsian } from "../isian/useIsian";
import { tanggalPanjang } from "../tampilan";

export const API_DISIPLIN = "/api/komite-keperawatan/disiplin";

/** Catat tindakan, atau perbaiki catatannya (`tindakan`). Surat keputusannya diunggah dari catatannya. */
export function DisiplinDialog({
  tenaga,
  tindakan,
  onTutup,
}: {
  tenaga: Pick<DetailTenaga, "id" | "hariIni">;
  tindakan?: TindakanDisiplin;
  onTutup: () => void;
}) {
  const toast = useToast();
  const router = useRouter();
  const f = useIsian<IsianDisiplin>({
    awal: tindakan ? { tindakan: tindakan.tindakan, keterangan: tindakan.keterangan } : ISIAN_DISIPLIN_KOSONG,
    versi: tindakan?.versi,
    kirim: async (nilai, versi) => {
      if (tindakan) {
        const { berubah } = await apiPatch<{ berubah: boolean }>(`${API_DISIPLIN}/${tindakan.id}`, { ...nilai, versi });
        toast.success(berubah ? "Tindakan diperbaiki" : "Tidak ada yang diubah");
      } else {
        await apiPost(API_DISIPLIN, { ...nilai, tenagaId: tenaga.id });
        toast.success("Tindakan disiplin dicatat");
      }
      router.refresh();
      onTutup();
    },
  });
  const henti = hentiDari(f.nilai.tindakan);

  return (
    <DialogIsian
      f={f}
      judul={tindakan ? "Perbaiki tindakan disiplin" : "Catat tindakan disiplin"}
      ikon={Scale}
      keterangan={
        tindakan ? `Dicatat ${tanggalPanjang(tindakan.tanggal)}.` : `Untuk keputusan yang sudah terbit. Tercatat dengan tanggal hari ini, ${tanggalPanjang(tenaga.hariIni)}.`
      }
      labelSimpan="Simpan"
      onTutup={onTutup}
      className="sm:max-w-lg"
    >
      <KolomSaran f={f} kolom="tindakan" wajib saran={SARAN_TINDAKAN} maxLength={BATAS_DISIPLIN.tindakan} />
      {henti && (
        <p data-uji="henti-sip" className="flex gap-2 rounded-lg bg-danger-soft px-3 py-2 text-danger-ink">
          <Ban className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            SIP orang ini akan dihitung <span className="font-semibold">tidak berlaku</span> {sampaiKapan(henti)}.
          </span>
        </p>
      )}
      <KolomParagraf
        f={f}
        kolom="keterangan"
        rows={3}
        maxLength={BATAS_DISIPLIN.keterangan}
        petunjuk="Misalnya nomor surat atau lamanya. Jangan menulis data pasien."
      />
    </DialogIsian>
  );
}

/** Kapan SIP yang dihentikan sebuah tindakan dihitung berlaku lagi. */
export const sampaiKapan = (henti: "STR" | "SIP"): string =>
  henti === "STR" ? "sampai tindakannya ditandai selesai" : "sampai SIP baru yang terbit sesudahnya dicatat, atau tindakannya ditandai selesai";
