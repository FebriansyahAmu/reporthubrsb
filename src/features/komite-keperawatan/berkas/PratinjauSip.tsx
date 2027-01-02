"use client";

import type { BerkasIzin } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { waktuWita } from "../tampilan";
import { Pratinjau } from "./Pratinjau";

/** Lihat scan SIP tanpa meninggalkan halaman orangnya. */
export function PratinjauSip({ berkas: b, nomor, onTutup }: { berkas: BerkasIzin; nomor: string; onTutup: () => void }) {
  return (
    <Pratinjau
      url={`/api/komite-keperawatan/berkas/${b.id}`}
      gambar={b.gambar}
      judul={`Scan SIP nomor ${nomor}`}
      keterangan={
        <>
          {b.nama}. Diunggah oleh {b.oleh}, {waktuWita(b.waktu)}
        </>
      }
      onTutup={onTutup}
      className="tema-netral"
    />
  );
}
