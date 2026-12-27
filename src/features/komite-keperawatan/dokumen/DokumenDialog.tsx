"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { FilePenLine, FileUp } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { apiPatch } from "@/lib/api-client";
import {
  DAFTAR_KELOMPOK,
  JENIS_BERNOMOR,
  JENIS_DOKUMEN,
  JENIS_PER_TAUTAN,
  KELOMPOK_PROKER,
  type JenisDokumen,
  type KelompokProker,
} from "@/server/modules/komite-keperawatan/komkep.proker.constants";
import { isianDokumen, KOLOM_DOKUMEN, labelNilaiKegiatan, type IsianDokumen } from "@/server/modules/komite-keperawatan/komkep.proker.isian";
import type { BerkasTampil } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { KolomBerkas } from "../berkas/KolomBerkas";
import { denganBerkas, useBerkas } from "../berkas/useBerkas";
import { DialogIsian } from "../isian/DialogIsian";
import { KolomPilih, KolomTanggal, KolomTeks, KotakCentang } from "../isian/Kolom";
import { useIsian } from "../isian/useIsian";
import { API_DOKUMEN } from "../program-kerja/tampilan";
import { kirimDokumen, type AsalDokumen } from "./kirimDokumen";

export const ISIAN_DOKUMEN_KOSONG: IsianDokumen = { jenis: "", judul: "", nomor: "", tanggal: "", kelompok: "", terbatas: "" };

/** Boleh tidaknya tanda "terbatas" dipilih, dan bagaimana dijelaskan. */
export type PilihanTerbatas = "PILIHAN" | "SELALU" | "TIDAK";

/** Unggah dokumen baru, atau ubah keterangan yang sudah ada (`lama`; berkasnya tidak ditimpa). */
export function DokumenDialog({
  judul,
  keterangan,
  asal,
  lama,
  awal,
  terbatas,
  etik,
  hariIni,
  catatan,
  onTutup,
}: {
  judul: string;
  keterangan?: ReactNode;
  asal: AsalDokumen;
  lama?: BerkasTampil & { kelompok: KelompokProker | null };
  /** Isian yang sudah diketahui dari tempat asalnya. */
  awal?: Partial<IsianDokumen>;
  terbatas: PilihanTerbatas;
  /** Boleh memilih Subkomite Etik dan Disiplin. */
  etik: boolean;
  hariIni: string;
  catatan?: ReactNode;
  onTutup: () => void;
}) {
  const toast = useToast();
  const router = useRouter();
  const berkas = useBerkas();
  const f = useIsian<IsianDokumen>({
    awal: lama ? isianDokumen(lama) : { ...ISIAN_DOKUMEN_KOSONG, ...awal },
    versi: lama?.versi,
    teksNilai: labelNilaiKegiatan,
    kirim: async (nilai, versi) => {
      if (lama) {
        const { berubah } = await apiPatch<{ berubah: boolean }>(`${API_DOKUMEN}/${lama.id}`, { ...nilai, versi });
        toast.success(berubah ? "Keterangan dokumen disimpan" : "Tidak ada yang diubah");
      } else {
        await berkas.unggah((siap, maju) => kirimDokumen(nilai, asal, siap, maju));
        toast.success("Dokumen diunggah", nilai.judul);
      }
      router.refresh();
      onTutup();
    },
  });
  const form = lama ? f : denganBerkas(f, berkas);
  const jenis = f.nilai.jenis as JenisDokumen;
  // Laporan evaluasi satu-satunya jenis yang tempatnya tetap.
  const jenisTetap = lama?.jenis === "EVALUASI" || (!lama && awal?.jenis === "EVALUASI");
  const pilihanJenis = JENIS_PER_TAUTAN[asal.tautan].filter((j) => j !== "EVALUASI");
  const kelompok = DAFTAR_KELOMPOK.filter((k) => etik || k !== "ETIK");

  return (
    <DialogIsian
      f={{
        ...form,
        simpan: async (e) => {
          // Berkas wajib: tanpa itu tidak ada yang bisa dikirim.
          if (lama || berkas.pilihan) return form.simpan(e);
          e.preventDefault();
          f.form.current?.querySelector<HTMLElement>('[data-kolom="berkas"] input')?.focus();
          toast.error("Pilih berkasnya dulu");
        },
      }}
      judul={judul}
      ikon={lama ? FilePenLine : FileUp}
      keterangan={keterangan}
      labelSimpan={lama ? "Simpan" : "Unggah"}
      fokus={lama ? "judul" : "berkas"}
      onTutup={onTutup}
      className="tema-netral sm:max-w-lg"
    >
      {!lama && <KolomBerkas label="Berkas" wajib b={berkas} terkunci={f.sibuk} />}
      <div className="grid gap-x-4 gap-y-3.5 @md:grid-cols-2">
        {!jenisTetap && (
          <KolomPilih
            f={f}
            kolom="jenis"
            label={KOLOM_DOKUMEN.jenis}
            wajib
            kosong="Pilih jenis"
            grup={[{ opsi: pilihanJenis.map((j) => ({ value: j, label: JENIS_DOKUMEN[j] })) }]}
          />
        )}
        <KolomTanggal
          f={f}
          kolom="tanggal"
          label={KOLOM_DOKUMEN.tanggal}
          wajib
          dari="2000-01-01"
          sampai={hariIni}
          petunjuk={!lama && "Tanggal di dokumennya, bukan tanggal unggah."}
        />
        <KolomTeks f={f} kolom="judul" label={KOLOM_DOKUMEN.judul} wajib className="@md:col-span-full" />
        <KolomTeks f={f} kolom="nomor" label={KOLOM_DOKUMEN.nomor} wajib={JENIS_BERNOMOR.includes(jenis)} />
        {asal.tautan === "" && (
          <KolomPilih
            f={f}
            kolom="kelompok"
            label={KOLOM_DOKUMEN.kelompok}
            kosong="Seluruh komite"
            grup={[{ opsi: kelompok.map((k) => ({ value: k, label: KELOMPOK_PROKER[k].label })) }]}
          />
        )}
      </div>
      {terbatas === "PILIHAN" && (
        <KotakCentang
          data-uji="terbatas"
          label="Dokumen terbatas"
          keterangan="Hanya terlihat oleh pemegang izin disiplin, termasuk judulnya."
          checked={f.nilai.terbatas === "ya"}
          onChange={(v) => f.ubah("terbatas", v ? "ya" : "")}
        />
      )}
      {terbatas === "SELALU" && (
        <p className="rounded-lg bg-muted px-3 py-2 text-[13px]">
          Dokumen ini selalu terbatas karena asalnya terbatas: hanya terlihat oleh pemegang izin disiplin, termasuk judulnya.
        </p>
      )}
      {catatan && <p className="rounded-lg bg-warning-soft px-3 py-2 text-[13px] text-warning-ink">{catatan}</p>}
    </DialogIsian>
  );
}
