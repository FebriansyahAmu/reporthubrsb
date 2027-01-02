"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/Toast";
import { apiPatch, apiPost, pesanGalat } from "@/lib/api-client";
import { JENIS_PROSES, type JenisIzin } from "@/server/modules/komite-keperawatan/komkep.constants";
import { ISIAN_IZIN_KOSONG, isianIzin, type IsianIzin } from "@/server/modules/komite-keperawatan/komkep.isian";
import type { IzinTenaga, ProsesTenaga } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { KolomBerkas } from "../berkas/KolomBerkas";
import { denganBerkas, kirimBerkasSip, useBerkas } from "../berkas/useBerkas";
import { DialogIsian } from "../isian/DialogIsian";
import { KotakCentang } from "../isian/Kolom";
import { KolomIzin } from "../isian/KolomIzin";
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
  const berkas = useBerkas();

  const f = useIsian<IsianIzin>({
    awal: izin ? isianIzin(izin) : ISIAN_IZIN_KOSONG,
    versi: izin?.versi,
    kirim: async (nilai, versi) => {
      let izinId = izin?.id;
      if (izin) {
        const { berubah } = await apiPatch<{ berubah: boolean }>(`${url}/izin/${izin.id}`, { ...nilai, jenis, versi });
        if (berubah || !berkas.pilihan) toast.success(berubah ? `${jenis} diperbaiki` : "Tidak ada yang diubah");
      } else {
        ({ id: izinId } = await apiPost<{ id: string }>(`${url}/izin`, { ...nilai, jenis, proses: menutup && selesai ? { id: menutup.id, versi: menutup.versi } : null }));
        toast.success(`${jenis} dicatat`, menutup && selesai ? "Pengurusannya ditandai selesai." : undefined);
      }
      // SIP-nya sudah tersimpan: gagal mengunggah tidak membuat formulirnya dikirim dua kali.
      const idSip = izinId;
      if (idSip && berkas.pilihan) {
        try {
          await berkas.unggah((siap, maju) => kirimBerkasSip(url, idSip, siap, maju));
          if (izin) toast.success(izin.berkas ? "Berkas SIP diganti" : "Berkas SIP diunggah");
        } catch (e) {
          toast.error("Berkas SIP belum terunggah", `${pesanGalat(e)} Isian SIP-nya sudah tersimpan; unggah lagi di bagian SIP.`);
        }
      }
      router.refresh();
      onTutup();
    },
  });

  return (
    <DialogIsian
      f={denganBerkas(f, berkas)}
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
      className="tema-netral sm:max-w-lg"
    >
      <KolomIzin f={f} jenis={jenis} hariIni={hariIni} />
      {jenis === "SIP" && <KolomBerkas label="Berkas SIP" b={berkas} tersimpan={izin?.berkas} terkunci={f.sibuk} />}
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
