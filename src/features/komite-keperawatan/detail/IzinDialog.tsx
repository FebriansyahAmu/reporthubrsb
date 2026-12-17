"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { useToast } from "@/components/ui/Toast";
import { apiPatch, apiPost } from "@/lib/api-client";
import { masaLewatBatas, tambahBulan } from "@/server/modules/komite-keperawatan/komkep.aturan";
import { JENIS_PROSES, MASA_SIP_TAHUN, PENERBIT_SIP, type JenisIzin } from "@/server/modules/komite-keperawatan/komkep.constants";
import { uraiTanggal } from "@/server/modules/komite-keperawatan/komkep.impor";
import { ISIAN_IZIN_KOSONG, isianIzin, keTeksTanggal, type IsianIzin } from "@/server/modules/komite-keperawatan/komkep.isian";
import type { IzinTenaga, ProsesTenaga } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { DialogIsian } from "../isian/DialogIsian";
import { KolomTanggal, KolomTeks, KotakCentang } from "../isian/Kolom";
import { useIsian } from "../isian/useIsian";

/** Catat STR/SIP baru, atau perbaiki yang sudah tercatat (`izin`). SIP perpanjangan selalu dicatat sebagai SIP baru. */
export function IzinDialog({
  url,
  jenis,
  izin,
  proses,
  hariIni,
  fokus,
  onTutup,
}: {
  /** API orangnya. */
  url: string;
  jenis: JenisIzin;
  izin?: IzinTenaga;
  /** Pengurusan berjalan, yang bisa selesai dengan terbitnya SIP ini. */
  proses: ProsesTenaga | null;
  hariIni: string;
  fokus?: keyof IsianIzin;
  onTutup: () => void;
}) {
  const toast = useToast();
  const router = useRouter();
  const menutup = jenis === "SIP" && !izin ? proses : null;
  const [selesai, setSelesai] = useState(true);

  const f = useIsian<IsianIzin>({
    awal: izin ? isianIzin(izin) : ISIAN_IZIN_KOSONG,
    versi: izin?.versi,
    kirim: async (nilai, versi) => {
      if (izin) {
        const { berubah } = await apiPatch<{ berubah: boolean }>(`${url}/izin/${izin.id}`, { ...nilai, jenis, versi });
        toast.success(berubah ? `${jenis} diperbaiki` : "Tidak ada yang diubah");
      } else {
        await apiPost(`${url}/izin`, { ...nilai, jenis, proses: menutup && selesai ? { id: menutup.id, versi: menutup.versi } : null });
        toast.success(`${jenis} dicatat`, menutup && selesai ? "Pengurusannya ditandai selesai." : undefined);
      }
      router.refresh();
      onTutup();
    },
  });

  const terbit = uraiTanggal(f.nilai.terbit.trim());
  const sampai = uraiTanggal(f.nilai.sampai.trim());
  const limaTahun = terbit && tambahBulan(terbit, MASA_SIP_TAHUN * 12);
  const tahun = Number(hariIni.slice(0, 4));

  return (
    <DialogIsian
      f={f}
      judul={izin ? `Perbaiki ${jenis}` : jenis === "SIP" ? "Catat SIP baru" : "Catat STR"}
      keterangan={
        jenis === "SIP" &&
        (izin
          ? "Untuk membetulkan salah ketik. SIP hasil perpanjangan dicatat sebagai SIP baru."
          : "SIP yang lama tetap tersimpan sebagai riwayat.")
      }
      labelSimpan="Simpan"
      fokus={fokus ?? "nomor"}
      onTutup={onTutup}
      className="sm:max-w-lg"
    >
      <KolomTeks f={f} kolom="nomor" wajib />
      <KolomTeks f={f} kolom="penerbit" saran={jenis === "SIP" ? PENERBIT_SIP : undefined} />
      <div className="grid gap-x-4 gap-y-3 @sm:grid-cols-2">
        <KolomTanggal f={f} kolom="terbit" dari="2000-01-01" sampai={hariIni} />
        <KolomTanggal
          f={f}
          kolom="sampai"
          wajib={jenis === "SIP"}
          dari="2000-01-01"
          sampai={`${tahun + 10}-12-31`}
          petunjuk={
            jenis === "STR" ? (
              "Kosongkan bila berlaku seumur hidup."
            ) : limaTahun && limaTahun !== sampai ? (
              <Button
                variant="outline"
                size="sm"
                className="mt-1 pointer-coarse:h-11"
                onClick={() => f.ubah("sampai", keTeksTanggal(limaTahun))}
              >
                Isi {MASA_SIP_TAHUN} tahun sejak terbit
              </Button>
            ) : undefined
          }
        />
      </div>
      {jenis === "SIP" && masaLewatBatas(terbit, sampai) && (
        <p data-uji="masa-lebih" className="flex gap-2 rounded-lg bg-warning-soft px-3 py-2 text-warning-ink">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          Masa berlakunya lebih dari {MASA_SIP_TAHUN} tahun. Cocokkan tanggalnya dengan lembar SIP.
        </p>
      )}
      {menutup && (
        <KotakCentang
          label="Pengurusan SIP selesai"
          keterangan={`${JENIS_PROSES[menutup.jenis]} yang sedang berjalan ditutup dengan SIP ini.`}
          checked={selesai}
          onChange={setSelesai}
        />
      )}
    </DialogIsian>
  );
}
