"use client";

import { useRouter } from "next/navigation";
import { Ban, Scale } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { apiPatch, apiPost } from "@/lib/api-client";
import { hentiDari } from "@/server/modules/komite-keperawatan/komkep.disiplin.aturan";
import { BATAS_DISIPLIN, ISIAN_DISIPLIN_KOSONG, SARAN_TINDAKAN, type IsianDisiplin, type IsianSp2 } from "@/server/modules/komite-keperawatan/komkep.disiplin.constants";
import type { DisiplinTenaga, TindakanDisiplin } from "@/server/modules/komite-keperawatan/komkep.disiplin.service";
import { duaAngka, nomorSp1Dari, tingkatSp } from "@/server/modules/komite-keperawatan/komkep.sp2";
import type { DetailTenaga } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { DialogIsian } from "../isian/DialogIsian";
import { KolomParagraf, KolomSaran } from "../isian/Kolom";
import { useIsian } from "../isian/useIsian";
import { tanggalPanjang } from "../tampilan";
import { IsianSurat } from "./IsianSurat";

export const API_DISIPLIN = "/api/komite-keperawatan/disiplin";

const isianDari = (t: TindakanDisiplin): IsianDisiplin => {
  const isian = { ...ISIAN_DISIPLIN_KOSONG };
  for (const k of Object.keys(isian) as (keyof IsianDisiplin)[]) isian[k] = t[k];
  return isian;
};

/**
 * Catat tindakan, atau perbaiki catatannya (`tindakan`). Untuk SP-2, suratnya disusun sekaligus;
 * surat keputusan lain diunggah dari catatannya.
 */
export function DisiplinDialog({
  tenaga,
  disiplin,
  tindakan,
  buatSurat = false,
  onSurat,
  onTutup,
}: {
  tenaga: Pick<DetailTenaga, "id" | "hariIni">;
  disiplin: DisiplinTenaga;
  tindakan?: TindakanDisiplin;
  /** Dibuka untuk membuat surat SP-2 yang belum ada. */
  buatSurat?: boolean;
  /** Suratnya baru disimpan: tampilkan. */
  onSurat: (id: string) => void;
  onTutup: () => void;
}) {
  const toast = useToast();
  const router = useRouter();
  const { siap, urutTerakhir, belumDiisi } = disiplin.persiapanSp2;
  const tanggal = tindakan?.tanggal ?? tenaga.hariIni;
  const tahun = Number(tanggal.slice(0, 4));
  const nomorSp1 = nomorSp1Dari(disiplin.tindakan.filter((t) => t.id !== tindakan?.id), tanggal);
  const adaSurat = (isian: IsianDisiplin) => siap && tingkatSp(isian.tindakan) === 2 && isian.buatSurat === "ya";
  const saran: IsianSp2 = {
    // SP-2 yang sengaja dicatat tanpa surat tidak tiba-tiba dibuatkan saat catatannya diperbaiki.
    buatSurat: tindakan && tingkatSp(tindakan.tindakan) === 2 && !buatSurat ? "" : "ya",
    urut: duaAngka((urutTerakhir[tahun] ?? 0) + 1),
    pelanggaran: "Absensi",
    nomorSp1,
    hadapTanggal: "",
    hadapJam: "09.00",
    hadapTempat: "Ruang Kepegawaian",
  };
  const f = useIsian<IsianDisiplin>({
    awal: tindakan ? isianDari(tindakan) : ISIAN_DISIPLIN_KOSONG,
    saran: tindakan?.sp2 ? undefined : saran,
    saranMengalah: true,
    versi: tindakan?.versi,
    kirim: async (nilai, versi) => {
      const surat = adaSurat(nilai);
      const isi = { ...nilai, buatSurat: surat ? "ya" : "" };
      let id = tindakan?.id;
      if (id) {
        const { berubah } = await apiPatch<{ berubah: boolean }>(`${API_DISIPLIN}/${id}`, { ...isi, versi });
        toast.success(berubah ? (surat ? "Tindakan dan suratnya disimpan" : "Tindakan diperbaiki") : "Tidak ada yang diubah");
      } else {
        try {
          ({ id } = await apiPost<{ id: string }>(API_DISIPLIN, { ...isi, tenagaId: tenaga.id, tahunFormulir: tahun }));
        } catch (e) {
          // Formulir yang terbuka melewati pergantian tahun mengambil tanggal dan nomor terakhir yang baru.
          router.refresh();
          throw e;
        }
        toast.success(surat ? "Tindakan dicatat, suratnya siap dicetak" : "Tindakan disiplin dicatat");
      }
      router.refresh();
      if (surat) onSurat(id);
      else onTutup();
    },
  });
  const henti = hentiDari(f.nilai.tindakan);
  const tingkat = tingkatSp(f.nilai.tindakan);
  const surat = adaSurat(f.nilai);

  return (
    <DialogIsian
      f={f}
      judul={buatSurat ? "Buat surat SP-2" : tindakan ? "Perbaiki tindakan disiplin" : "Catat tindakan disiplin"}
      ikon={Scale}
      keterangan={
        tindakan ? `Dicatat ${tanggalPanjang(tindakan.tanggal)}.` : `Untuk keputusan yang sudah terbit. Tercatat dengan tanggal hari ini, ${tanggalPanjang(tenaga.hariIni)}.`
      }
      labelSimpan={surat ? "Simpan dan lihat surat" : "Simpan"}
      fokus={buatSurat ? "hadapTanggal" : undefined}
      onTutup={onTutup}
      className="tema-netral sm:max-w-lg"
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
      {siap && tingkat === 2 && <IsianSurat f={f} tanggal={tanggal} belumDiisi={belumDiisi} dariCatatan={nomorSp1} lengkap={Boolean(tindakan?.sp2)} />}
      <KolomParagraf
        f={f}
        kolom="keterangan"
        rows={3}
        maxLength={BATAS_DISIPLIN.keterangan}
        petunjuk={
          surat
            ? "Tidak tercetak di surat. Jangan menulis data pasien."
            : tingkat === 1
              ? "Tulis nomor suratnya, supaya terisi sendiri bila nanti terbit SP-2."
              : "Misalnya nomor surat atau lamanya. Jangan menulis data pasien."
        }
      />
    </DialogIsian>
  );
}

/** Kapan SIP yang dihentikan sebuah tindakan dihitung berlaku lagi. */
export const sampaiKapan = (henti: "STR" | "SIP"): string =>
  henti === "STR" ? "sampai tindakannya ditandai selesai" : "sampai SIP baru yang terbit sesudahnya dicatat, atau tindakannya ditandai selesai";
