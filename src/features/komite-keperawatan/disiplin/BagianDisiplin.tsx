"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, Check, CircleCheck, EllipsisVertical, Eye, FilePenLine, FileText, Hourglass, Lock, Plus, RotateCcw, Scale, ShieldCheck, Trash2, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/shadcn/dropdown-menu";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { STATUS_KERJA } from "@/server/modules/komite-keperawatan/komkep.constants";
import type { DisiplinTenaga, TindakanDisiplin } from "@/server/modules/komite-keperawatan/komkep.disiplin.service";
import type { BolehDisiplin } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { tingkatSp } from "@/server/modules/komite-keperawatan/komkep.sp2";
import type { BerkasIzin, DetailTenaga } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { AlasanDialog } from "../AlasanDialog";
import { BerkasTersimpan } from "../berkas/BerkasTersimpan";
import { Pratinjau } from "../berkas/Pratinjau";
import { kirimBerkas } from "../berkas/useBerkas";
import { Bagian, Kosong, Lipatan } from "../detail/bagian";
import { PulihkanTombol } from "../PulihkanTombol";
import { tanggalPanjang, waktuWita } from "../tampilan";
import { API_DISIPLIN, DisiplinDialog, sampaiKapan } from "./DisiplinDialog";

type Terbuka =
  | { dialog: "isi"; tindakan?: TindakanDisiplin; buatSurat?: boolean }
  | { dialog: "lihat-sp2"; id: string }
  | { dialog: "selesai" | "lanjutkan" | "hapus"; tindakan: TindakanDisiplin }
  | { dialog: "lihat-surat" | "hapus-surat"; tindakan: TindakanDisiplin; surat: BerkasIzin };

/** Berkas yang diunggah: untuk SP-2 dari aplikasi, pindaian yang sudah ditandatangani. */
const namaBerkas = (t: TindakanDisiplin) => (t.sp2 ? "Surat bertanda tangan" : "Surat keputusan");

/**
 * Tindakan disiplin seseorang. Hanya dirender bagi pemegang izinnya; server tidak mengirim isinya
 * kepada yang lain. `onBerhenti` membuka formulir status kerja (null bila tidak boleh mengubahnya).
 */
export function BagianDisiplin({
  d,
  disiplin,
  boleh,
  onBerhenti,
}: {
  d: DetailTenaga;
  disiplin: DisiplinTenaga;
  boleh: BolehDisiplin;
  onBerhenti?: () => void;
}) {
  const [terbuka, setTerbuka] = useState<Terbuka | null>(null);
  const { tindakan, terhapus, persiapanSp2 } = disiplin;
  const diberhentikan = d.statusKerja !== "BERHENTI" && tindakan.some((t) => t.memberhentikan && !t.selesai);
  return (
    <Bagian
      judul="Tindakan disiplin"
      ikon={Scale}
      warna="kuning"
      uji="disiplin"
      tanda={
        <Badge variant="secondary" title="Hanya terlihat oleh pemegang izin Etik & Disiplin">
          <Lock aria-hidden />
          Terbatas
        </Badge>
      }
      aksi={
        boleh.buat && (
          <Button size="sm" variant="outline" className="pointer-coarse:h-11" onClick={() => setTerbuka({ dialog: "isi" })}>
            <Plus data-icon="inline-start" aria-hidden />
            Catat tindakan
          </Button>
        )
      }
    >
      <div className="space-y-4">
        {diberhentikan && (
          <div data-uji="tawaran-berhenti" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-warning-soft px-3 py-2 text-warning-ink">
            <TriangleAlert className="size-4 shrink-0" aria-hidden />
            <p className="min-w-0 flex-1 basis-56">Sudah diberhentikan, tetapi status kerjanya masih &ldquo;{STATUS_KERJA[d.statusKerja]}&rdquo;.</p>
            {onBerhenti && (
              <Button size="sm" variant="outline" className="text-foreground pointer-coarse:h-11" onClick={onBerhenti}>
                Ubah menjadi Berhenti
              </Button>
            )}
          </div>
        )}
        {tindakan.length === 0 ? (
          <Kosong ikon={ShieldCheck} judul="Belum pernah mendapat tindakan disiplin" warna="hijau" />
        ) : (
          <ul className="space-y-3">
            {tindakan.map((t) => (
              <Tindakan key={t.id} t={t} boleh={boleh} bisaSurat={persiapanSp2.siap} buka={setTerbuka} />
            ))}
          </ul>
        )}
        {boleh.hapus && terhapus.length > 0 && (
          <Lipatan judul="Tindakan yang dihapus" jumlah={terhapus.length} uji="disiplin-terhapus">
            <ul className="divide-y">
              {terhapus.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2">
                  <p className="min-w-0 wrap-anywhere">
                    {t.tindakan}
                    <span className="text-muted-foreground">, dicatat {tanggalPanjang(t.tanggal)}</span>
                  </p>
                  <PulihkanTombol url={`${API_DISIPLIN}/${t.id}/pulihkan`} apa={t.tindakan} />
                </li>
              ))}
            </ul>
          </Lipatan>
        )}
      </div>
      {terbuka && <DialogAktif t={terbuka} d={d} disiplin={disiplin} buka={setTerbuka} tutup={() => setTerbuka(null)} />}
    </Bagian>
  );
}

/** Satu catatan. Yang belum selesai disorot kuning; merah hanya untuk akibatnya pada SIP. */
function Tindakan({ t, boleh, bisaSurat, buka }: { t: TindakanDisiplin; boleh: BolehDisiplin; bisaSurat: boolean; buka: (t: Terbuka) => void }) {
  const { sp2, surat, selesai } = t;
  return (
    <li
      data-tindakan={t.id}
      data-selesai={selesai ? "" : undefined}
      className={cn("rounded-lg border border-l-4 px-3.5 py-3", selesai ? "border-l-border-strong" : "border-warning/40 border-l-warning bg-warning-soft/40")}
    >
      <div className="flex flex-wrap items-start gap-x-2 gap-y-2">
        <div className="min-w-0 flex-1 basis-48">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className={cn("font-medium wrap-anywhere", selesai && "text-muted-foreground")}>{t.tindakan}</h3>
            <Badge variant={selesai ? "success" : "warning"}>
              {selesai ? <CircleCheck aria-hidden /> : <Hourglass aria-hidden />}
              {selesai ? "Selesai" : "Berjalan"}
            </Badge>
          </div>
          <p className="mt-0.5 text-[13px] text-muted-foreground tabular-nums">Dicatat {tanggalPanjang(t.tanggal)}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {boleh.ubah && !selesai && (
            <Button size="sm" variant="outline" className="pointer-coarse:h-11" onClick={() => buka({ dialog: "selesai", tindakan: t })}>
              <Check data-icon="inline-start" aria-hidden />
              Tandai selesai
              <span className="sr-only">, {t.tindakan}</span>
            </Button>
          )}
          {(boleh.ubah || boleh.hapus) && <MenuTindakan t={t} boleh={boleh} buka={buka} />}
        </div>
      </div>

      {t.keterangan && <p className="mt-2 max-w-prose whitespace-pre-line wrap-anywhere">{t.keterangan}</p>}
      {t.henti && !selesai && (
        <p className="mt-2 flex items-start gap-1.5 text-[13px] text-danger-ink">
          <Ban className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          SIP-nya dihitung tidak berlaku {sampaiKapan(t.henti)}.
        </p>
      )}
      {selesai && (
        <p className="mt-2 text-[13px] wrap-anywhere text-muted-foreground">
          Ditandai selesai {waktuWita(selesai.waktu)}. Alasan: {selesai.alasan}
        </p>
      )}
      {sp2 && (
        <div data-uji="sp2" className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border bg-card px-3 py-2.5">
          <span className="grid size-9 shrink-0 place-content-center rounded-lg bg-warning-soft text-warning-ink" aria-hidden>
            <FileText className="size-4.5" />
          </span>
          <div className="min-w-0 flex-1 basis-52">
            <p className="font-medium tabular-nums wrap-anywhere">{sp2.nomor}</p>
            <p className="text-[13px] text-muted-foreground tabular-nums wrap-anywhere">Menghadap {sp2.hadap}</p>
          </div>
          <Button size="sm" className="pointer-coarse:h-11" onClick={() => buka({ dialog: "lihat-sp2", id: t.id })}>
            <Eye data-icon="inline-start" aria-hidden />
            Lihat surat
            <span className="sr-only"> {sp2.nomor}</span>
          </Button>
        </div>
      )}
      {!sp2 && !surat && bisaSurat && boleh.ubah && !selesai && tingkatSp(t.tindakan) === 2 && (
        <Button size="sm" className="mt-3 pointer-coarse:h-11" onClick={() => buka({ dialog: "isi", tindakan: t, buatSurat: true })}>
          <FileText data-icon="inline-start" aria-hidden />
          Buat surat SP-2
        </Button>
      )}
      {(surat || boleh.ubah) && (
        <div className="mt-3">
          <BerkasTersimpan
            nama={namaBerkas(t)}
            milik={`${t.tindakan}, ${tanggalPanjang(t.tanggal)}`}
            berkas={surat}
            kirim={(siap, maju) => kirimBerkas(`${API_DISIPLIN}/${t.id}/berkas`, siap, maju)}
            boleh={boleh}
            onLihat={() => surat && buka({ dialog: "lihat-surat", tindakan: t, surat })}
            onHapus={() => surat && buka({ dialog: "hapus-surat", tindakan: t, surat })}
          />
        </div>
      )}
    </li>
  );
}

const BUTIR = "gap-2 pointer-coarse:py-2.5";

function MenuTindakan({ t, boleh, buka }: { t: TindakanDisiplin; boleh: BolehDisiplin; buka: (t: Terbuka) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button size="icon-sm" variant="ghost" aria-label={`Pilihan untuk ${t.tindakan}`} className="-mr-1.5 text-muted-foreground pointer-coarse:size-11">
            <EllipsisVertical aria-hidden />
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="tema-netral w-52">
        {boleh.ubah && (
          <DropdownMenuItem className={BUTIR} onClick={() => buka({ dialog: "isi", tindakan: t })}>
            <FilePenLine aria-hidden />
            Perbaiki
          </DropdownMenuItem>
        )}
        {boleh.ubah && t.selesai && (
          <DropdownMenuItem className={BUTIR} onClick={() => buka({ dialog: "lanjutkan", tindakan: t })}>
            <RotateCcw aria-hidden />
            Batalkan tanda selesai
          </DropdownMenuItem>
        )}
        {boleh.ubah && boleh.hapus && <DropdownMenuSeparator />}
        {boleh.hapus && (
          <DropdownMenuItem variant="destructive" className={BUTIR} onClick={() => buka({ dialog: "hapus", tindakan: t })}>
            <Trash2 aria-hidden />
            Hapus
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function DialogAktif({
  t,
  d,
  disiplin,
  buka,
  tutup,
}: {
  t: Terbuka;
  d: DetailTenaga;
  disiplin: DisiplinTenaga;
  buka: (t: Terbuka) => void;
  tutup: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const segarkan = (pesan: string) => () => {
    toast.success(pesan);
    router.refresh();
    tutup();
  };
  if (t.dialog === "isi") {
    return (
      <DisiplinDialog tenaga={d} disiplin={disiplin} tindakan={t.tindakan} buatSurat={t.buatSurat} onSurat={(id) => buka({ dialog: "lihat-sp2", id })} onTutup={tutup} />
    );
  }
  if (t.dialog === "lihat-sp2") {
    return (
      <Pratinjau
        url={`${API_DISIPLIN}/${t.id}/sp2`}
        gambar={false}
        judul="Surat Peringatan 2"
        keterangan={`Untuk ${d.nama}. Cetak di kertas Legal (21,6 × 35,6 cm). Setiap kali dibuka tercatat.`}
        onTutup={tutup}
        className="tema-netral"
      />
    );
  }
  const catatan = t.tindakan;
  const sebutan = <span className="wrap-anywhere">{catatan.tindakan}</span>;
  const url = `${API_DISIPLIN}/${catatan.id}`;
  switch (t.dialog) {
    case "selesai":
      return (
        <AlasanDialog
          judul="Tandai tindakan ini selesai?"
          keterangan={
            <>
              {sebutan}. Catatannya tetap ada, tetapi orangnya tidak disorot lagi di daftar{catatan.henti && " dan SIP-nya kembali dihitung menurut tanggalnya"}.
            </>
          }
          label="Tandai selesai"
          url={`${url}/selesai`}
          versi={catatan.versi}
          onSelesai={segarkan("Tindakan ditandai selesai")}
          onTutup={tutup}
          className="tema-netral"
        />
      );
    case "lanjutkan":
      return (
        <AlasanDialog
          judul="Batalkan tanda selesai?"
          keterangan={<>{sebutan}. Orangnya disorot lagi di daftar{catatan.henti && " dan SIP-nya kembali dihitung tidak berlaku"}.</>}
          label="Batalkan tanda selesai"
          url={`${url}/lanjutkan`}
          versi={catatan.versi}
          onSelesai={segarkan("Tanda selesai dibatalkan")}
          onTutup={tutup}
          className="tema-netral"
        />
      );
    case "hapus":
      return (
        <AlasanDialog
          judul="Hapus tindakan ini?"
          keterangan={<>{sebutan}. Untuk yang salah catat atau keputusannya dibatalkan. Bila masanya sudah habis, pakai Tandai selesai.</>}
          label="Hapus"
          url={`${url}/hapus`}
          versi={catatan.versi}
          onSelesai={segarkan("Tindakan dihapus")}
          onTutup={tutup}
          className="tema-netral"
        />
      );
    case "lihat-surat":
      return (
        <Pratinjau
          url={`${API_DISIPLIN}/berkas/${t.surat.id}`}
          gambar={t.surat.gambar}
          judul={namaBerkas(catatan)}
          keterangan={
            <>
              {sebutan}. {t.surat.nama}, diunggah oleh {t.surat.oleh}, {waktuWita(t.surat.waktu)}. Setiap kali dibuka tercatat.
            </>
          }
          onTutup={tutup}
          className="tema-netral"
        />
      );
    case "hapus-surat":
      return (
        <AlasanDialog
          judul={`Hapus ${namaBerkas(catatan).toLowerCase()} ini?`}
          keterangan={
            <>
              <span className="wrap-anywhere">{t.surat.nama}</span>. Catatan tindakannya tetap tersimpan. Untuk menukar dengan berkas lain, pakai
              Ganti.
            </>
          }
          label="Hapus berkas"
          url={`${API_DISIPLIN}/berkas/${t.surat.id}/hapus`}
          onSelesai={segarkan(`${namaBerkas(catatan)} dihapus`)}
          onTutup={tutup}
          className="tema-netral"
        />
      );
  }
}
