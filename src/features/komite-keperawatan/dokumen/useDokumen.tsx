"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/Toast";
import { apiPost, pesanGalat } from "@/lib/api-client";
import type { BerkasTampil } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { AlasanDialog } from "../AlasanDialog";
import { API_DOKUMEN } from "../program-kerja/tampilan";
import { DokumenDialog, type PilihanTerbatas } from "./DokumenDialog";
import type { AsalDokumen } from "./kirimDokumen";
import { PratinjauDokumen } from "./PratinjauDokumen";

/** Dokumen beserta tempat asalnya: cukup untuk mengubah keterangannya. */
type DokumenBerasal = { dokumen: BerkasTampil; asal: AsalDokumen; terbatas: PilihanTerbatas };

type Terbuka = { apa: "lihat"; dokumen: BerkasTampil } | ({ apa: "ubah" } & DokumenBerasal) | { apa: "hapus"; dokumen: BerkasTampil };

/** Dialog lihat, ubah, dan hapus satu dokumen; dipakai panel jadwal, evaluasi, penetapan, dan rapat. */
export function useDokumen({ hariIni }: { hariIni: string }): {
  dialog: ReactNode;
  lihat: (d: BerkasTampil) => void;
  ubah: (d: DokumenBerasal) => void;
  hapus: (d: BerkasTampil) => void;
} {
  const toast = useToast();
  const router = useRouter();
  const [terbuka, setTerbuka] = useState<Terbuka | null>(null);
  const tutup = () => setTerbuka(null);

  async function pulihkan(d: BerkasTampil) {
    try {
      await apiPost(`${API_DOKUMEN}/${d.id}/pulihkan`, {});
      toast.success("Dokumen dikembalikan", d.judul);
    } catch (e) {
      toast.error("Dokumen belum dikembalikan", pesanGalat(e));
    }
    router.refresh();
  }

  let dialog: ReactNode = null;
  if (terbuka?.apa === "lihat") dialog = <PratinjauDokumen dokumen={terbuka.dokumen} onTutup={tutup} />;
  else if (terbuka?.apa === "ubah") {
    dialog = (
      <DokumenDialog
        judul="Ubah keterangan dokumen"
        keterangan="Berkasnya tetap. Untuk menukar berkasnya, unggah yang baru lalu hapus yang ini."
        asal={terbuka.asal}
        lama={terbuka.dokumen}
        terbatas={terbuka.terbatas}
        hariIni={hariIni}
        onTutup={tutup}
      />
    );
  } else if (terbuka) {
    const { dokumen } = terbuka;
    dialog = (
      <AlasanDialog
        judul="Hapus dokumen ini?"
        keterangan={
          <>
            <span className="font-medium wrap-anywhere text-foreground">{dokumen.judul}</span> tidak lagi tampil di sini. Setelah dihapus, tombol Urungkan
            muncul beberapa detik.
          </>
        }
        label="Hapus"
        className="tema-netral"
        url={`${API_DOKUMEN}/${dokumen.id}/hapus`}
        versi={dokumen.versi}
        onSelesai={() => {
          toast.show("success", { title: "Dokumen dihapus", description: dokumen.judul, aksi: { label: "Urungkan", jalankan: () => void pulihkan(dokumen) } });
          router.refresh();
          tutup();
        }}
        onTutup={tutup}
      />
    );
  }

  return {
    dialog,
    lihat: (dokumen) => setTerbuka({ apa: "lihat", dokumen }),
    ubah: (d) => setTerbuka({ apa: "ubah", ...d }),
    hapus: (dokumen) => setTerbuka({ apa: "hapus", dokumen }),
  };
}
