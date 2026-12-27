"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarCog, CalendarPlus } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { apiPatch, apiPost } from "@/lib/api-client";
import { DAFTAR_KELOMPOK, KELOMPOK_PROKER, type KelompokProker } from "@/server/modules/komite-keperawatan/komkep.proker.constants";
import {
  ISIAN_KEGIATAN_KOSONG,
  isianKegiatan,
  KOLOM_KEGIATAN,
  labelNilaiKegiatan,
  teksBulan,
  type IsianKegiatan,
} from "@/server/modules/komite-keperawatan/komkep.proker.isian";
import type { KegiatanTampil } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { DialogIsian } from "../isian/DialogIsian";
import { KolomParagraf, KolomPilih, KotakCentang } from "../isian/Kolom";
import { useIsian } from "../isian/useIsian";
import { berisi } from "./jadwal";
import { KolomBulan } from "./KolomBulan";
import { API_PROKER, dimintaAlasan } from "./tampilan";

type Isian = IsianKegiatan & { alasan: string };

/** Tambah kegiatan, atau ubah yang ada (`kegiatan`). */
export function KegiatanDialog({
  tahun,
  kegiatan,
  kelompok,
  ditetapkan,
  disiplin,
  onTutup,
}: {
  tahun: number;
  kegiatan?: KegiatanTampil;
  /** Kelompok yang sudah diketahui saat menambah. */
  kelompok?: KelompokProker;
  /** Sesudah ditetapkan, perubahannya wajib beralasan. */
  ditetapkan: boolean;
  /** Boleh mengelola kegiatan etik yang hanya berjalan bila ada kasus. */
  disiplin: boolean;
  onTutup: () => void;
}) {
  const toast = useToast();
  const router = useRouter();
  // Bisa ditetapkan orang lain selagi dialog ini terbuka: server lalu meminta alasannya.
  const [diminta, setDiminta] = useState(false);
  const beralasan = ditetapkan || diminta;
  const terkunci = kegiatan?.jadwal.filter(berisi).map((j) => j.bulan) ?? [];
  const f = useIsian<Isian>({
    awal: {
      ...(kegiatan ? isianKegiatan(kegiatan, kegiatan.jadwal.map((j) => j.bulan)) : { ...ISIAN_KEGIATAN_KOSONG, kelompok: kelompok ?? "" }),
      alasan: "",
    },
    versi: kegiatan?.versi,
    teksNilai: labelNilaiKegiatan,
    galatLain: (e) => {
      if (dimintaAlasan(e)) setDiminta(true);
      return false;
    },
    kirim: async (nilai, versi) => {
      if (kegiatan) {
        const { berubah } = await apiPatch<{ berubah: boolean }>(`${API_PROKER}/kegiatan/${kegiatan.id}`, { ...nilai, versi });
        toast.success(berubah ? "Kegiatan disimpan" : "Tidak ada yang diubah");
      } else {
        await apiPost(`${API_PROKER}/kegiatan`, { ...nilai, tahun });
        toast.success("Kegiatan ditambahkan", nilai.nama);
      }
      router.refresh();
      onTutup();
    },
  });
  const rahasia = f.nilai.kelompok === "ETIK" && f.nilai.bersyarat === "ya";

  return (
    <DialogIsian
      f={f}
      judul={kegiatan ? "Ubah kegiatan" : `Tambah kegiatan ${tahun}`}
      ikon={kegiatan ? CalendarCog : CalendarPlus}
      labelSimpan={kegiatan ? "Simpan" : "Tambah"}
      fokus={kegiatan || kelompok ? "nama" : "kelompok"}
      onTutup={onTutup}
      className="tema-netral sm:max-w-lg"
    >
      <KolomPilih
        f={f}
        kolom="kelompok"
        label={KOLOM_KEGIATAN.kelompok}
        wajib
        kosong="Pilih kelompok"
        grup={[{ opsi: DAFTAR_KELOMPOK.map((k) => ({ value: k, label: KELOMPOK_PROKER[k].label })) }]}
        petunjuk={terkunci.length > 0 && "Tidak bisa diganti lagi karena sudah ada catatan pelaksanaannya."}
      />
      <KolomParagraf f={f} kolom="nama" label={KOLOM_KEGIATAN.nama} wajib />
      <KolomBulan
        f={f}
        kolom="bulan"
        label={KOLOM_KEGIATAN.bulan}
        wajib
        terkunci={terkunci}
        petunjuk={terkunci.length > 0 && `${teksBulan(terkunci)} sudah punya catatan atau berkas, jadi tidak bisa dilepas.`}
      />
      <KotakCentang
        label={KOLOM_KEGIATAN.perluLaporan}
        keterangan="Diingatkan bila laporannya belum diunggah 7 hari setelah kegiatan."
        checked={f.nilai.perluLaporan === "ya"}
        onChange={(v) => f.ubah("perluLaporan", v ? "ya" : "")}
      />
      <div>
        <KotakCentang
          label={KOLOM_KEGIATAN.bersyarat}
          keterangan="Bulan tanpa kasus dicatat “nihil” dan tetap dihitung terlaksana."
          checked={f.nilai.bersyarat === "ya"}
          onChange={(v) => f.ubah("bersyarat", v ? "ya" : "")}
        />
        {f.galat.bersyarat && (
          <p role="alert" className="mt-1 ml-6 text-[13px] text-danger-ink">
            {f.galat.bersyarat}
          </p>
        )}
      </div>
      {rahasia && (
        <p className="rounded-lg bg-muted px-3 py-2 text-[13px]">
          Catatan dan berkas kegiatan ini hanya terlihat oleh pemegang izin disiplin.
          {!disiplin && " Anda tidak memegang izin itu, jadi kegiatan ini hanya bisa disimpan oleh pemegangnya."}
        </p>
      )}
      <KolomParagraf f={f} kolom="keterangan" label={KOLOM_KEGIATAN.keterangan} />
      {beralasan && (
        <KolomParagraf
          f={f}
          kolom="alasan"
          label="Alasan perubahan"
          wajib={!kegiatan}
          petunjuk={
            kegiatan
              ? "Program kerja sudah ditetapkan. Wajib diisi bila nama, kelompok, atau bulannya berubah."
              : "Program kerja sudah ditetapkan, jadi penambahannya dicatat beserta alasannya."
          }
        />
      )}
    </DialogIsian>
  );
}
