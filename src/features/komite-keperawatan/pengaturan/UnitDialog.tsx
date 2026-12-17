"use client";

import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/Toast";
import { apiPatch, apiPost } from "@/lib/api-client";
import { KOLOM_UNIT } from "@/server/modules/komite-keperawatan/komkep.isian";
import type { UnitPengaturan } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { DialogIsian } from "../isian/DialogIsian";
import { KolomTeks, KotakCentang } from "../isian/Kolom";
import { useIsian } from "../isian/useIsian";

const API = "/api/komite-keperawatan/pengaturan/unit";

/** Tambah (tanpa `unit`) atau ubah satu unit. */
export function UnitDialog({ unit, kelompok, onTutup }: { unit?: UnitPengaturan; kelompok: string[]; onTutup: () => void }) {
  const toast = useToast();
  const router = useRouter();
  const f = useIsian({
    awal: {
      nama: unit?.nama ?? "",
      kelompok: unit?.kelompok ?? "",
      pelayanan: String(unit?.pelayanan ?? true),
      aktif: String(unit?.aktif ?? true),
    },
    kirim: async (nilai) => {
      const isi = { ...nilai, pelayanan: nilai.pelayanan === "true", aktif: nilai.aktif === "true" };
      if (unit) {
        const { berubah } = await apiPatch<{ berubah: boolean }>(`${API}/${unit.id}`, { ...isi, diubahAt: unit.diubahAt });
        toast.success(berubah ? "Unit disimpan" : "Tidak ada yang diubah");
      } else {
        await apiPost(API, isi);
        toast.success("Unit ditambahkan");
      }
      router.refresh();
      onTutup();
    },
  });

  return (
    <DialogIsian
      f={f}
      judul={unit ? "Ubah unit" : "Tambah unit"}
      labelSimpan={unit ? "Simpan" : "Tambah"}
      onTutup={onTutup}
      className="sm:max-w-md"
    >
      <KolomTeks f={f} kolom="nama" label={KOLOM_UNIT.nama} wajib />
      <KolomTeks
        f={f}
        kolom="kelompok"
        wajib
        saran={kelompok}
        petunjuk="Unit sekelompok dijumlahkan bersama di dashboard. Pilih yang sudah ada atau tulis baru."
      />
      <KotakCentang
        label="Melayani pasien"
        keterangan="Orang di unit ini yang tidak punya SIP berlaku ditandai “Melayani tanpa SIP”."
        checked={f.nilai.pelayanan === "true"}
        onChange={(v) => f.ubah("pelayanan", String(v))}
      />
      {unit && (
        <KotakCentang
          label="Masih dipakai"
          keterangan={
            unit.orang > 0
              ? `Bila tidak dipakai, unit ini tidak bisa dipilih lagi. ${unit.orang} orang di dalamnya tetap tercatat di sini sampai dipindahkan.`
              : "Bila tidak dipakai, unit ini tidak bisa dipilih lagi."
          }
          checked={f.nilai.aktif === "true"}
          onChange={(v) => f.ubah("aktif", String(v))}
        />
      )}
    </DialogIsian>
  );
}
