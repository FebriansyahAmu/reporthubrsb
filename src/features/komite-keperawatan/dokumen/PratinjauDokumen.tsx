"use client";

import { JENIS_DOKUMEN } from "@/server/modules/komite-keperawatan/komkep.proker.constants";
import type { BerkasTampil } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { Pratinjau } from "../berkas/Pratinjau";
import { API_DOKUMEN } from "../program-kerja/tampilan";
import { tanggalPanjang } from "../tampilan";

export function PratinjauDokumen({ dokumen: d, onTutup }: { dokumen: BerkasTampil; onTutup: () => void }) {
  return (
    <Pratinjau
      className="tema-netral"
      url={`${API_DOKUMEN}/${d.id}`}
      gambar={d.mime.startsWith("image/")}
      judul={d.judul}
      keterangan={[JENIS_DOKUMEN[d.jenis], d.nomor && `nomor ${d.nomor}`, tanggalPanjang(d.tanggal)].filter(Boolean).join(", ")}
      onTutup={onTutup}
    />
  );
}
