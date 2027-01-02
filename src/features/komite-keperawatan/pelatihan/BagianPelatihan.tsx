"use client";

import { GraduationCap } from "lucide-react";
import type { DetailTenaga } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import type { BolehPelatihan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import type { PelatihanOrang as DataPelatihanOrang, PetugasPelatihan } from "@/server/modules/komite-keperawatan/komkep.pelatihan.service";
import { Bagian } from "../detail/bagian";
import { useDialogPelatihan } from "./dialog";
import { PenyediaPelatihan, usePelatihan } from "./konteks";
import { PelatihanOrang, TombolTambahPelatihan } from "./PelatihanOrang";
import { pelatihanPerOrang } from "./saring";

/** Bagian "Pelatihan" di halaman detail tenaga; hanya dirender bagi pemegang izin pelatihan. */
export function BagianPelatihan({ d, data, boleh }: { d: DetailTenaga; data: DataPelatihanOrang; boleh: BolehPelatihan }) {
  const orang: PetugasPelatihan = { id: d.id, nama: d.nama, profesi: d.profesi, unit: d.unit, rangkap: d.rangkap, bertugas: d.statusKerja === "AKTIF" };
  return (
    <PenyediaPelatihan data={{ ...data, petugas: [orang], unit: [] }} boleh={boleh}>
      <Isi orang={orang} />
    </PenyediaPelatihan>
  );
}

function Isi({ orang }: { orang: PetugasPelatihan }) {
  const { d } = usePelatihan();
  const [buka, dialog] = useDialogPelatihan();
  return (
    <Bagian judul="Pelatihan" ikon={GraduationCap} warna="biru" uji="pelatihan" aksi={<TombolTambahPelatihan orang={orang} buka={buka} />}>
      <PelatihanOrang orang={orang} diikuti={pelatihanPerOrang(d).get(orang.id) ?? []} buka={buka} />
      {dialog}
    </Bagian>
  );
}
