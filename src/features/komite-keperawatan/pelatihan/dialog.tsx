"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CalendarCog, GraduationCap, UserMinus, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/shadcn/dialog";
import { useToast } from "@/components/ui/Toast";
import { ApiError, apiPatch, apiPost } from "@/lib/api-client";
import { sesuaiProfesi } from "@/server/modules/komite-keperawatan/komkep.pelatihan.aturan";
import { BATAS_PELATIHAN } from "@/server/modules/komite-keperawatan/komkep.pelatihan.constants";
import { isianPeserta, KOLOM_PESERTA } from "@/server/modules/komite-keperawatan/komkep.pelatihan.isian";
import type { PelatihanTampil, PesertaTampil, PetugasPelatihan } from "@/server/modules/komite-keperawatan/komkep.pelatihan.service";
import { AlasanDialog } from "../AlasanDialog";
import { DaftarRiwayat } from "../DaftarRiwayat";
import { DialogIsian } from "../isian/DialogIsian";
import { Kolom, KolomParagraf, KolomPilih } from "../isian/Kolom";
import { useIsian } from "../isian/useIsian";
import { useKirim } from "../isian/useKirim";
import { usePelatihan } from "./konteks";
import { PelatihanDialog } from "./PelatihanDialog";
import { ingatTahun, PilihTahunRencana, tahunAwal } from "./PilihTahunRencana";
import { DAFTAR_KUNCI_PRIORITAS, kunciPrioritas } from "./saring";
import { API_PELATIHAN, TAMPILAN_PRIORITAS } from "./tampilan";
import { TambahPesertaDialog } from "./TambahPesertaDialog";

/** Satu peserta beserta nama orang dan pelatihannya, untuk judul dialognya. */
export type PesertaBernama = { peserta: PesertaTampil; orang: string; pelatihan: string };

export type BukaDialog =
  | { dialog: "ubah" | "hapus" | "riwayat" | "tambah-peserta"; pelatihan: PelatihanTampil }
  | { dialog: "tambah-pelatihan-orang"; orang: PetugasPelatihan }
  | { dialog: "isi-peserta" | "keluarkan"; peserta: PesertaBernama };

/**
 * Dialog milik satu daftar. Dirender di tempat pemanggilnya, supaya yang dibuka dari panel samping
 * menjadi dialog di dalam panel itu: menutupnya tidak ikut menutup panelnya.
 */
export function useDialogPelatihan(): [buka: (d: BukaDialog) => void, dialog: ReactNode] {
  const [t, setT] = useState<BukaDialog | null>(null);
  return [setT, t && <DialogAktif t={t} tutup={() => setT(null)} />];
}

function DialogAktif({ t, tutup }: { t: BukaDialog; tutup: () => void }) {
  const { d } = usePelatihan();
  switch (t.dialog) {
    case "ubah":
      return <PelatihanDialog pelatihan={t.pelatihan} lain={d.pelatihan.filter((p) => p.id !== t.pelatihan.id).map((p) => p.nama)} onTutup={tutup} />;
    case "hapus":
      return <HapusDialog pelatihan={t.pelatihan} onTutup={tutup} />;
    case "riwayat":
      return <RiwayatDialog pelatihan={t.pelatihan} onTutup={tutup} />;
    case "tambah-peserta":
      return <TambahPesertaDialog pelatihan={t.pelatihan} onTutup={tutup} />;
    case "tambah-pelatihan-orang":
      return <TambahUntukOrangDialog orang={t.orang} onTutup={tutup} />;
    case "isi-peserta":
      return <IsiPesertaDialog {...t.peserta} onTutup={tutup} />;
    case "keluarkan":
      return <KeluarkanDialog {...t.peserta} onTutup={tutup} />;
  }
}

/** Pertanyaan ya atau tidak; tidak ada yang diisi. */
function TanyaDialog({ kirim, onTutup, ...isi }: { judul: string; ikon: typeof Trash2; keterangan: ReactNode; labelSimpan: string; kirim: () => Promise<void>; onTutup: () => void; children: ReactNode }) {
  const f = useKirim({ kotor: false, kirim });
  return <DialogIsian f={f} bahaya onTutup={onTutup} className="tema-netral sm:max-w-md" {...isi} />;
}

function HapusDialog({ pelatihan: p, onTutup }: { pelatihan: PelatihanTampil; onTutup: () => void }) {
  const toast = useToast();
  const router = useRouter();
  return (
    <TanyaDialog
      judul="Hapus pelatihan ini?"
      ikon={Trash2}
      keterangan={p.nama}
      labelSimpan="Hapus"
      kirim={async () => {
        await apiPost(`${API_PELATIHAN}/${p.id}/hapus`, { versi: p.versi });
        toast.success("Pelatihan dihapus", p.nama);
        router.refresh();
        onTutup();
      }}
      onTutup={onTutup}
    >
      <p>Namanya hilang dari daftar. Pelatihan yang masih punya peserta tidak bisa dihapus.</p>
    </TanyaDialog>
  );
}

function KeluarkanDialog({ peserta: p, orang, pelatihan, onTutup }: PesertaBernama & { onTutup: () => void }) {
  const toast = useToast();
  const router = useRouter();
  const url = `${API_PELATIHAN}/peserta/${p.id}/hapus`;
  const judul = "Keluarkan dari pelatihan ini?";
  const selesai = () => {
    toast.success("Peserta dikeluarkan", `${orang}, ${pelatihan}`);
    router.refresh();
  };
  if (p.status === "SUDAH") {
    return (
      <AlasanDialog
        judul={judul}
        keterangan={
          <>
            {orang} tercatat sudah {pelatihan} pada {p.tahun}. Catatan itu akan hilang dari daftar.
          </>
        }
        label="Keluarkan"
        url={url}
        versi={p.versi}
        onSelesai={() => {
          selesai();
          onTutup();
        }}
        onTutup={onTutup}
        className="tema-netral"
      />
    );
  }
  return (
    <TanyaDialog
      judul={judul}
      ikon={UserMinus}
      keterangan={orang}
      labelSimpan="Keluarkan"
      kirim={async () => {
        await apiPost(url, { versi: p.versi });
        selesai();
        onTutup();
      }}
      onTutup={onTutup}
    >
      <p>
        Dikeluarkan dari {pelatihan} {p.tahun}. Bila orangnya menolak, lebih baik ganti statusnya menjadi Tidak bersedia supaya tercatat.
      </p>
    </TanyaDialog>
  );
}

function RiwayatDialog({ pelatihan: p, onTutup }: { pelatihan: PelatihanTampil; onTutup: () => void }) {
  return (
    <Dialog open onOpenChange={(buka) => !buka && onTutup()}>
      <DialogContent className="tema-netral flex max-h-[min(40rem,calc(100dvh-2rem))] flex-col gap-0 p-0 sm:max-w-lg">
        <DialogHeader className="shrink-0 border-b px-4 py-3 pr-12">
          <DialogTitle>Riwayat perubahan</DialogTitle>
          <DialogDescription>{p.nama}</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 overflow-y-auto overscroll-contain p-4">
          <DaftarRiwayat url={`${API_PELATIHAN}/${p.id}/riwayat`} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function IsiPesertaDialog({ peserta: p, orang, pelatihan, onTutup }: PesertaBernama & { onTutup: () => void }) {
  const { d } = usePelatihan();
  const toast = useToast();
  const router = useRouter();
  const { tahun, catatan } = isianPeserta(p);
  const f = useIsian({
    awal: { tahun, catatan },
    versi: p.versi,
    kirim: async (nilai, versi) => {
      const { berubah } = await apiPatch<{ berubah: number }>(`${API_PELATIHAN}/peserta`, {
        peserta: [{ id: p.id, versi, tahun: Number(nilai.tahun), catatan: nilai.catatan }],
      });
      toast.success(berubah > 0 ? "Tersimpan" : "Tidak ada yang diubah", orang);
      router.refresh();
      onTutup();
    },
  });
  return (
    <DialogIsian f={f} judul="Tahun dan catatan" ikon={CalendarCog} keterangan={`${orang}, ${pelatihan}`} labelSimpan="Simpan" onTutup={onTutup} className="tema-netral sm:max-w-md">
      <Kolom f={f} kolom="tahun" label={p.status === "SUDAH" ? "Tahun pelaksanaan" : "Tahun rencana"}>
        {(a) => (
          <PilihTahunRencana {...a} className="w-full" value={Number(f.nilai.tahun)} tahunIni={d.tahunIni} sampaiKini={p.status === "SUDAH"} onChange={(t) => f.ubah("tahun", String(t))} />
        )}
      </Kolom>
      <KolomParagraf
        f={f}
        kolom="catatan"
        label={KOLOM_PESERTA.catatan}
        maxLength={BATAS_PELATIHAN.catatan}
        petunjuk="Contoh: sudah magang. Terbaca semua yang membuka halaman ini, jadi jangan tulis alasan kesehatan atau keluarga."
      />
    </DialogIsian>
  );
}

function TambahUntukOrangDialog({ orang: o, onTutup }: { orang: PetugasPelatihan; onTutup: () => void }) {
  const { d } = usePelatihan();
  const toast = useToast();
  const router = useRouter();
  const f = useIsian({
    awal: { tenaga: "", tahun: String(tahunAwal(d.tahunIni)) },
    kirim: async ({ tenaga: pelatihanId, tahun }) => {
      if (!pelatihanId) throw new ApiError("Pilih pelatihannya.", 422, "VALIDATION", { fieldErrors: { tenaga: ["Pilih pelatihannya."] } });
      await apiPost(`${API_PELATIHAN}/${pelatihanId}/peserta`, { tenaga: [o.id], tahun: Number(tahun) });
      ingatTahun(Number(tahun));
      toast.success("Pelatihan ditambahkan", `${o.nama}: ${d.pelatihan.find((p) => p.id === pelatihanId)?.nama ?? ""}, ${tahun}`);
      router.refresh();
      onTutup();
    },
  });
  const terdaftarPada = (tahun: string) => new Set(d.peserta.filter((x) => x.tenagaId === o.id && String(x.tahun) === tahun).map((x) => x.pelatihanId));
  const terdaftar = terdaftarPada(f.nilai.tahun);
  const gantiTahun = (tahun: string) => {
    f.ubah("tahun", tahun);
    if (terdaftarPada(tahun).has(f.nilai.tenaga)) f.ubah("tenaga", "");
  };
  const bisa = Map.groupBy(
    d.pelatihan.filter((p) => sesuaiProfesi(p.untuk, o.profesi) && !terdaftar.has(p.id)),
    (p) => kunciPrioritas(p.prioritas),
  );
  const grup = DAFTAR_KUNCI_PRIORITAS.flatMap((k) => {
    const isi = bisa.get(k);
    return isi ? [{ label: TAMPILAN_PRIORITAS[k].label, opsi: isi.map((p) => ({ value: p.id, label: p.nama })) }] : [];
  });
  return (
    <DialogIsian f={f} judul="Tambah pelatihan" ikon={GraduationCap} keterangan={o.nama} labelSimpan="Tambah" onTutup={onTutup} className="tema-netral sm:max-w-md">
      {/* Kolomnya bernama "tenaga" supaya penolakan server tentang orang ini tampil di bawahnya. */}
      <KolomPilih f={f} kolom="tenaga" label="Pelatihan" wajib kosong="Pilih pelatihan" grup={grup} petunjuk="Yang tidak untuk profesinya atau sudah terdaftar di tahun itu tidak ditampilkan." />
      <Kolom f={f} kolom="tahun" label="Tahun">
        {(a) => <PilihTahunRencana {...a} className="w-full" value={Number(f.nilai.tahun)} tahunIni={d.tahunIni} onChange={(t) => gantiTahun(String(t))} />}
      </Kolom>
    </DialogIsian>
  );
}
