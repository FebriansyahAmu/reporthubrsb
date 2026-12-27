"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/Toast";
import type { KelompokProker } from "@/server/modules/komite-keperawatan/komkep.proker.constants";
import type { BerkasTampil } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { AlasanDialog } from "../AlasanDialog";
import { API_DOKUMEN } from "../program-kerja/tampilan";
import { DokumenDialog, type PilihanTerbatas } from "./DokumenDialog";
import type { AsalDokumen } from "./kirimDokumen";
import { PratinjauDokumen } from "./PratinjauDokumen";

/** Dokumen beserta tempat asalnya: cukup untuk mengubah keterangannya. */
export type DokumenBerasal = { dokumen: BerkasTampil & { kelompok: KelompokProker | null }; asal: AsalDokumen; terbatas: PilihanTerbatas };

type Terbuka = { apa: "lihat"; dokumen: BerkasTampil } | ({ apa: "ubah" } & DokumenBerasal) | { apa: "hapus"; dokumen: BerkasTampil };

/** Dialog lihat, ubah, dan hapus satu dokumen; dipakai panel jadwal, evaluasi, penetapan, rapat, dan halaman Dokumen. */
export function useDokumen({ hariIni, etik }: { hariIni: string; etik: boolean }): {
  dialog: ReactNode;
  lihat: (d: BerkasTampil) => void;
  ubah: (d: DokumenBerasal) => void;
  hapus: (d: BerkasTampil) => void;
} {
  const toast = useToast();
  const router = useRouter();
  const [terbuka, setTerbuka] = useState<Terbuka | null>(null);
  const tutup = () => setTerbuka(null);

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
        etik={etik}
        hariIni={hariIni}
        onTutup={tutup}
      />
    );
  } else if (terbuka) {
    dialog = (
      <AlasanDialog
        judul="Hapus dokumen ini?"
        keterangan={
          <>
            <span className="font-medium wrap-anywhere text-foreground">{terbuka.dokumen.judul}</span> hilang dari tempat asalnya dan halaman Dokumen, dan
            masih bisa dipulihkan dari Dokumen terhapus.
          </>
        }
        label="Hapus"
        className="tema-netral"
        url={`${API_DOKUMEN}/${terbuka.dokumen.id}/hapus`}
        versi={terbuka.dokumen.versi}
        onSelesai={() => {
          toast.success("Dokumen dihapus");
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
