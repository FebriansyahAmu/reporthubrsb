"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, Scale } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { useToast } from "@/components/ui/Toast";
import { apiPatch, apiPost, pesanGalat } from "@/lib/api-client";
import {
  BATAS_DISIPLIN,
  JALUR_DISIPLIN,
  KATEGORI_PELANGGARAN,
  MASA_TINDAKAN,
  sifatJenis,
  TINGKAT_DISIPLIN,
  type JalurDisiplin,
} from "@/server/modules/komite-keperawatan/komkep.disiplin.constants";
import {
  akhirMenurutLama,
  ISIAN_DISIPLIN_KOSONG,
  KOLOM_DISIPLIN,
  labelNilaiDisiplin,
  masaIsian,
  pilihanJenis,
  sesuaikanIsian,
  type IsianDisiplin,
  type KolomDisiplin,
} from "@/server/modules/komite-keperawatan/komkep.disiplin.isian";
import type { TindakanDisiplin } from "@/server/modules/komite-keperawatan/komkep.disiplin.service";
import { uraiTanggal } from "@/server/modules/komite-keperawatan/komkep.impor";
import type { DetailTenaga } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { KolomBerkas } from "../berkas/KolomBerkas";
import { denganBerkas, kirimBerkas, useBerkas } from "../berkas/useBerkas";
import { DialogIsian } from "../isian/DialogIsian";
import { Kelompok, KolomParagraf, KolomPilih, KolomRadio, KolomTanggal, KolomTeks } from "../isian/Kolom";
import { useIsian } from "../isian/useIsian";

export const API_DISIPLIN = "/api/komite-keperawatan/disiplin";

const KET_JALUR: Record<JalurDisiplin, string> = {
  KEPEGAWAIAN: "Hukuman disiplin pegawai dari atasan langsung atau pejabat pembina kepegawaian.",
  RS: "Tindakan direktur atas rekomendasi komite.",
  MDP: "Sanksi Majelis Disiplin Profesi, atau pencabutan SIP oleh penerbitnya.",
};

const terbaca = (tanggal: string) => uraiTanggal(tanggal.trim()) !== null;

/** Catat tindakan yang sudah diputuskan, atau perbaiki catatannya (`tindakan`). */
export function DisiplinDialog({
  tenaga,
  tindakan,
  bolehUnggah,
  onTutup,
}: {
  tenaga: Pick<DetailTenaga, "id" | "kepegawaian" | "hariIni">;
  tindakan?: TindakanDisiplin;
  bolehUnggah: boolean;
  onTutup: () => void;
}) {
  const toast = useToast();
  const router = useRouter();
  const berkas = useBerkas();
  const f = useIsian<IsianDisiplin>({
    awal: tindakan?.isian ?? ISIAN_DISIPLIN_KOSONG,
    versi: tindakan?.versi,
    teksNilai: labelNilaiDisiplin,
    kirim: async (nilai, versi) => {
      let id = tindakan?.id;
      if (id) {
        const { berubah } = await apiPatch<{ berubah: boolean }>(`${API_DISIPLIN}/${id}`, { ...nilai, versi });
        if (berubah || !berkas.pilihan) toast.success(berubah ? "Tindakan diperbaiki" : "Tidak ada yang diubah");
      } else {
        ({ id } = await apiPost<{ id: string }>(API_DISIPLIN, { ...nilai, tenagaId: tenaga.id }));
        toast.success("Tindakan disiplin dicatat");
      }
      // Tindakannya sudah tersimpan: gagal mengunggah tidak membuat formulirnya dikirim dua kali.
      if (berkas.pilihan) {
        try {
          await berkas.unggah((siap, maju) => kirimBerkas(`${API_DISIPLIN}/${id}/berkas`, siap, maju));
          if (tindakan) toast.success(tindakan.surat ? "Surat keputusan diganti" : "Surat keputusan diunggah");
        } catch (e) {
          toast.error("Surat keputusan belum terunggah", `${pesanGalat(e)} Tindakannya sudah tersimpan; unggah lagi dari catatannya.`);
        }
      }
      router.refresh();
      onTutup();
    },
  });

  const { nilai } = f;
  // Tanggal mulai terakhir yang terbaca, supaya lama hukumannya tidak hilang selagi diketik ulang.
  const [mulaiSah, setMulaiSah] = useState(nilai.mulai);
  const ubah = (kolom: KolomDisiplin, v: string) => {
    const baru = sesuaikanIsian(nilai, kolom, v, terbaca(nilai.mulai) ? nilai.mulai : mulaiSah);
    if (terbaca(baru.mulai)) setMulaiSah(baru.mulai);
    for (const k of Object.keys(baru) as KolomDisiplin[]) if (baru[k] !== nilai[k]) f.ubah(k, baru[k]);
  };
  const kolom = (k: KolomDisiplin) => ({ f: { ...f, ubah }, kolom: k, label: KOLOM_DISIPLIN[k] });

  const jenis = sifatJenis(nilai.jenis);
  const lain = nilai.jenis === "LAIN";
  const masa = masaIsian(nilai);
  const pns = tenaga.kepegawaian === "PNS";
  const tahun = Number(tenaga.hariIni.slice(0, 4));
  const [sk, mulai] = [uraiTanggal(nilai.tanggalSk.trim()), uraiTanggal(nilai.mulai.trim())];
  const lebihAwal = sk && mulai && mulai < sk;

  return (
    <DialogIsian
      f={denganBerkas(f, berkas)}
      judul={tindakan ? "Perbaiki tindakan disiplin" : "Catat tindakan disiplin"}
      ikon={Scale}
      keterangan={
        tindakan
          ? "Untuk membetulkan salah catat. Keputusan yang dibatalkan pejabat ditandai Dicabut."
          : "Hanya keputusan yang sudah terbit. Kasus yang masih diperiksa dan pembinaan biasa tidak dicatat di sini."
      }
      labelSimpan="Simpan"
      onTutup={onTutup}
      className="sm:max-w-2xl"
    >
      <Kelompok judul="Tindakan">
        <KolomRadio
          {...kolom("jalur")}
          wajib
          opsi={JALUR_DISIPLIN}
          petunjuk={KET_JALUR[nilai.jalur as JalurDisiplin] ?? "Siapa yang memutuskannya?"}
          className="@lg:col-span-2"
        />
        {nilai.jalur && (
          <KolomPilih
            {...kolom("jenis")}
            wajib
            kosong="Pilih jenis tindakan"
            grup={pilihanJenis(nilai.jalur, pns, nilai.jenis)}
            petunjuk={nilai.jalur === "KEPEGAWAIAN" && !pns && !lain && "Di luar daftar ini, pilih Lainnya dan tulis bunyinya seperti di surat."}
            className="@lg:col-span-2"
          />
        )}
        {jenis?.henti && (
          <p data-uji="henti-sip" className="flex gap-2 rounded-lg bg-danger-soft px-3 py-2 text-danger-ink @lg:col-span-2">
            <Ban className="mt-0.5 size-4 shrink-0" aria-hidden />
            {jenis.henti === "STR"
              ? "Selama STR dinonaktifkan, SIP orang ini dihitung tidak berlaku. Semua yang melihat datanya ikut tahu, tetapi tidak sebabnya."
              : "Sejak tanggal mulai, SIP orang ini dihitung tidak berlaku sampai SIP baru dicatat. Semua yang melihat datanya ikut tahu, tetapi tidak sebabnya."}
          </p>
        )}
        {lain && (
          <>
            <KolomTeks {...kolom("jenisTeks")} wajib maxLength={BATAS_DISIPLIN.jenisTeks} petunjuk="Salin dari surat keputusannya." className="@lg:col-span-2" />
            <KolomRadio {...kolom("tingkat")} wajib opsi={TINGKAT_DISIPLIN} />
            <KolomRadio {...kolom("masa")} wajib opsi={MASA_TINDAKAN} />
          </>
        )}
        <KolomPilih
          {...kolom("kategori")}
          wajib
          kosong="Pilih kategori"
          grup={[{ opsi: Object.entries(KATEGORI_PELANGGARAN).map(([value, label]) => ({ value, label })) }]}
          className="@lg:col-span-2"
        />
      </Kelompok>

      <Kelompok judul="Surat keputusan">
        <KolomTanggal {...kolom("tanggalSk")} wajib dari="2000-01-01" sampai={tenaga.hariIni} />
        <KolomTeks {...kolom("nomorSk")} wajib={nilai.jenis !== "TEGURAN_LISAN"} maxLength={BATAS_DISIPLIN.nomorSk} />
        <KolomTeks {...kolom("penetap")} wajib maxLength={BATAS_DISIPLIN.penetap} petunjuk="Jabatan yang menandatangani." className="@lg:col-span-2" />
        {bolehUnggah && (
          <KolomBerkas label="Berkas surat keputusan" b={berkas} tersimpan={tindakan?.surat} terkunci={f.sibuk} className="@lg:col-span-2" />
        )}
      </Kelompok>

      <Kelompok judul="Masa berlaku">
        <KolomTanggal
          {...kolom("mulai")}
          wajib
          dari="2000-01-01"
          sampai={`${tahun + 2}-12-31`}
          petunjuk={
            lebihAwal ? (
              <span className="text-warning-ink">Sebelum tanggal keputusan. Cocokkan dengan suratnya.</span>
            ) : (
              nilai.jalur === "KEPEGAWAIAN" && pns && "Untuk PNS: hari kerja ke-15 sejak keputusan diterima."
            )
          }
        />
        {masa === "BERJANGKA" && (
          <KolomTanggal
            {...kolom("sampai")}
            wajib
            dari="2000-01-01"
            sampai={`${tahun + 10}-12-31`}
            petunjuk={jenis?.bulan && <Lamanya bulan={jenis.bulan} mulai={nilai.mulai} sampai={nilai.sampai} onPilih={(v) => ubah("sampai", v)} />}
          />
        )}
        {masa === "MENETAP" && <p className="self-center text-[13px] text-muted-foreground">Menetap: tidak ada tanggal akhirnya.</p>}
      </Kelompok>

      <Kelompok judul="Uraian" keterangan="Boleh dikosongkan">
        <KolomParagraf
          {...kolom("uraian")}
          label="Uraian singkat"
          rows={3}
          maxLength={BATAS_DISIPLIN.uraian}
          petunjuk="Jangan menulis nama atau nomor rekam medis pasien."
          className="@lg:col-span-2"
        />
      </Kelompok>
    </DialogIsian>
  );
}

/** Lama hukuman menurut aturannya; memilihnya mengisi tanggal akhir. */
function Lamanya({ bulan, mulai, sampai, onPilih }: { bulan: readonly number[]; mulai: string; sampai: string; onPilih: (sampai: string) => void }) {
  if (!akhirMenurutLama(mulai, bulan[0])) return "Terisi sendiri setelah tanggal mulainya diisi.";
  return (
    <span role="group" aria-label="Lama hukuman" className="mt-1 flex flex-wrap items-center gap-1.5">
      {bulan.map((b) => {
        const akhir = akhirMenurutLama(mulai, b);
        const terpilih = akhir === sampai;
        return (
          <Button
            key={b}
            size="xs"
            variant={terpilih ? "secondary" : "outline"}
            aria-pressed={terpilih}
            className="tabular-nums pointer-coarse:h-11 pointer-coarse:px-3"
            onClick={() => onPilih(akhir)}
          >
            {b} bulan
          </Button>
        );
      })}
    </span>
  );
}
