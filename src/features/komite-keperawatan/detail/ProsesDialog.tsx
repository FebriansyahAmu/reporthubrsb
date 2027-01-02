"use client";

import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/Toast";
import { apiPatch, apiPost } from "@/lib/api-client";
import { JENIS_PROSES, TAHAP_PROSES } from "@/server/modules/komite-keperawatan/komkep.constants";
import { isianProses, keTeksTanggal, type IsianProses } from "@/server/modules/komite-keperawatan/komkep.isian";
import type { ProsesTenaga } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { DialogIsian } from "../isian/DialogIsian";
import { KolomParagraf, KolomRadio, KolomTanggal } from "../isian/Kolom";
import { useIsian } from "../isian/useIsian";

/** Mulai mengurus SIP, atau perbarui pengurusan yang berjalan (`proses`). */
export function ProsesDialog({
  url,
  proses,
  tahap,
  pernahPunyaSip,
  hariIni,
  onTutup,
}: {
  url: string;
  proses: ProsesTenaga | null;
  /** Tahap yang diklik di halamannya: langsung terpilih, tinggal disimpan. */
  tahap?: string;
  pernahPunyaSip: boolean;
  hariIni: string;
  onTutup: () => void;
}) {
  const toast = useToast();
  const router = useRouter();
  const f = useIsian<IsianProses>({
    awal: proses
      ? isianProses(proses)
      : { jenis: pernahPunyaSip ? "PERPANJANGAN" : "BARU", tahap: "", mulai: keTeksTanggal(hariIni), target: "", kendala: "" },
    saran: tahap ? { tahap } : undefined,
    versi: proses?.versi,
    kirim: async (nilai, versi) => {
      if (proses) {
        const { berubah } = await apiPatch<{ berubah: boolean }>(`${url}/proses/${proses.id}`, { ...nilai, versi });
        toast.success(berubah ? "Pengurusan diperbarui" : "Tidak ada yang diubah");
      } else {
        await apiPost(`${url}/proses`, nilai);
        toast.success("Pengurusan SIP dimulai");
      }
      router.refresh();
      onTutup();
    },
  });
  const tahun = Number(hariIni.slice(0, 4));

  return (
    <DialogIsian
      f={f}
      judul={proses ? "Perbarui pengurusan SIP" : "Mulai pengurusan SIP"}
      labelSimpan={proses ? "Simpan" : "Mulai"}
      fokus={proses ? "tahap" : undefined}
      onTutup={onTutup}
      className="tema-netral sm:max-w-lg"
    >
      <KolomRadio f={f} kolom="jenis" wajib opsi={JENIS_PROSES} />
      <KolomRadio f={f} kolom="tahap" label="Sudah sampai mana" wajib tegak opsi={TAHAP_PROSES} />
      <div className="grid gap-x-4 gap-y-3 @sm:grid-cols-2">
        <KolomTanggal f={f} kolom="mulai" dari="2000-01-01" sampai={hariIni} />
        <KolomTanggal f={f} kolom="target" dari="2000-01-01" sampai={`${tahun + 5}-12-31`} />
      </div>
      <KolomParagraf f={f} kolom="kendala" petunjuk="Misalnya SKP belum cukup atau akun perizinan bermasalah." />
    </DialogIsian>
  );
}
