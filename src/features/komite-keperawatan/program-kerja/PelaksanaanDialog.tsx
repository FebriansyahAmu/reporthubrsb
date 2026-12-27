"use client";

import { useRouter } from "next/navigation";
import { ClipboardPen } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { apiPatch } from "@/lib/api-client";
import { keTeksTanggal } from "@/server/modules/komite-keperawatan/komkep.isian";
import { NAMA_BULAN } from "@/server/modules/komite-keperawatan/komkep.proker.aturan";
import { BATAS_LAPORAN_HARI, CATATAN_PELAKSANAAN } from "@/server/modules/komite-keperawatan/komkep.proker.constants";
import { isianPelaksanaan, KOLOM_PELAKSANAAN, labelNilaiKegiatan, type IsianPelaksanaan } from "@/server/modules/komite-keperawatan/komkep.proker.isian";
import { DialogIsian } from "../isian/DialogIsian";
import { KolomParagraf, KolomRadio, KolomTanggal } from "../isian/Kolom";
import { useIsian } from "../isian/useIsian";
import type { JadwalTerpilih } from "./jadwal";
import { API_PROKER } from "./tampilan";

const PETUNJUK_HAMBATAN: Partial<Record<string, string>> = {
  BELUM: "Misalnya mengapa mundur dan rencana tanggal penggantinya. Keadaannya tidak berubah sampai dilaksanakan.",
  TIDAK: "Jadwal ini tetap dihitung di rencana, jadi capaiannya berkurang.",
};

/** Catat, perbaiki, atau kosongkan pelaksanaan satu jadwal. */
export function PelaksanaanDialog({
  terpilih: { kegiatan, jadwal },
  tahun,
  hariIni,
  onTutup,
}: {
  terpilih: JadwalTerpilih;
  tahun: number;
  hariIni: string;
  onTutup: () => void;
}) {
  const toast = useToast();
  const router = useRouter();
  const baru = jadwal.catatan === "BELUM";
  const bulan = NAMA_BULAN[jadwal.bulan - 1];
  const { rapat } = jadwal;
  const f = useIsian<IsianPelaksanaan>({
    awal: isianPelaksanaan({ ...jadwal, nihil: jadwal.catatan === "NIHIL", tidakDilaksanakan: jadwal.catatan === "TIDAK" }),
    saran: baru ? { catatan: "SELESAI", ...(rapat && rapat.tanggal <= hariIni && { mulai: keTeksTanggal(rapat.tanggal) }) } : undefined,
    versi: jadwal.versi,
    teksNilai: labelNilaiKegiatan,
    kirim: async (nilai, versi) => {
      const { berubah } = await apiPatch<{ berubah: boolean }>(`${API_PROKER}/jadwal/${jadwal.id}`, { ...nilai, versi });
      if (!berubah) toast.success("Tidak ada yang diubah");
      else if (nilai.catatan === "BELUM") toast.success(baru ? "Hambatan disimpan" : "Catatan pelaksanaan dikosongkan");
      else {
        const ingat = nilai.catatan === "SELESAI" && kegiatan.perluLaporan && jadwal.laporan?.keadaan !== "ADA";
        toast.success("Pelaksanaan dicatat", ingat ? `Unggah laporannya paling lambat ${BATAS_LAPORAN_HARI} hari setelah kegiatan.` : undefined);
      }
      router.refresh();
      onTutup();
    },
  });
  const { catatan } = f.nilai;
  const opsi = {
    SELESAI: CATATAN_PELAKSANAAN.SELESAI,
    // Yang dijalankan lewat rapat tidak bisa nihil; hubungannya dilepas dulu di halaman rapatnya.
    ...(kegiatan.bersyarat && !rapat && { NIHIL: CATATAN_PELAKSANAAN.NIHIL }),
    BELUM: CATATAN_PELAKSANAAN.BELUM,
    ...(!rapat && { TIDAK: CATATAN_PELAKSANAAN.TIDAK }),
  };
  // Tanggal pelaksanaan harus di tahun program kerjanya dan tidak setelah hari ini.
  const batas = { dari: `${tahun}-01-01`, sampai: hariIni < `${tahun}-12-31` ? hariIni : `${tahun}-12-31` };

  return (
    <DialogIsian
      f={f}
      judul={baru ? "Catat pelaksanaan" : "Ubah catatan pelaksanaan"}
      ikon={ClipboardPen}
      keterangan={`${kegiatan.nama}, ${bulan} ${tahun}`}
      labelSimpan="Simpan"
      fokus={baru ? "mulai" : "catatan"}
      onTutup={onTutup}
      className="tema-netral sm:max-w-lg"
    >
      <KolomRadio f={f} kolom="catatan" label={KOLOM_PELAKSANAAN.catatan} wajib tegak opsi={opsi} />
      {catatan === "SELESAI" && (
        <>
          <div className="grid gap-x-4 gap-y-3.5 @sm:grid-cols-2">
            <KolomTanggal f={f} kolom="mulai" label={KOLOM_PELAKSANAAN.mulai} wajib {...batas} />
            <KolomTanggal f={f} kolom="selesai" label={KOLOM_PELAKSANAAN.selesai} {...batas} petunjuk="Isi bila lebih dari sehari." />
          </div>
          <KolomParagraf f={f} kolom="hasil" label={KOLOM_PELAKSANAAN.hasil} petunjuk="Singkat saja; rinciannya ada di laporan kegiatan." />
        </>
      )}
      {catatan === "NIHIL" && (
        <p className="rounded-lg bg-muted px-3 py-2 text-[13px]">
          Tidak ada kasus pada {bulan} {tahun}. Jadwal ini tetap dihitung terlaksana dan tidak perlu laporan.
        </p>
      )}
      {catatan === "BELUM" && !baru && (
        <p className="rounded-lg bg-warning-soft px-3 py-2 text-[13px] text-warning-ink">
          Tanggal dan hasil yang sudah dicatat akan dikosongkan. Berkasnya tetap tersimpan.
        </p>
      )}
      {catatan !== "NIHIL" && (
        <KolomParagraf
          f={f}
          kolom="hambatan"
          label={catatan === "TIDAK" ? "Alasan tidak dilaksanakan" : KOLOM_PELAKSANAAN.hambatan}
          wajib={catatan === "TIDAK"}
          petunjuk={PETUNJUK_HAMBATAN[catatan]}
        />
      )}
      <p className="text-[13px] text-muted-foreground">
        Jangan menulis nama pasien atau tenaga di sini{kegiatan.kelompok === "ETIK" && ", termasuk rincian kasus etik"}.
      </p>
    </DialogIsian>
  );
}
