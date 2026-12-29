"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, Check, EllipsisVertical, FilePenLine, Lock, Plus, RotateCcw, Trash2, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/shadcn/dropdown-menu";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { STATUS_KERJA } from "@/server/modules/komite-keperawatan/komkep.constants";
import type { DisiplinTenaga, TindakanDisiplin } from "@/server/modules/komite-keperawatan/komkep.disiplin.service";
import type { BolehDisiplin } from "@/server/modules/komite-keperawatan/komkep.jaga";
import type { BerkasIzin, DetailTenaga } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { AlasanDialog } from "../AlasanDialog";
import { BerkasTersimpan } from "../berkas/BerkasTersimpan";
import { Pratinjau } from "../berkas/Pratinjau";
import { kirimBerkas } from "../berkas/useBerkas";
import { Bagian, Kosong } from "../detail/bagian";
import { PulihkanTombol } from "../PulihkanTombol";
import { tanggalPanjang, waktuWita } from "../tampilan";
import { API_DISIPLIN, DisiplinDialog, sampaiKapan } from "./DisiplinDialog";

export const ID_DISIPLIN = "tindakan-disiplin";

type Terbuka =
  | { dialog: "isi"; tindakan?: TindakanDisiplin }
  | { dialog: "selesai" | "lanjutkan" | "hapus"; tindakan: TindakanDisiplin }
  | { dialog: "lihat-surat" | "hapus-surat"; tindakan: TindakanDisiplin; surat: BerkasIzin };

/**
 * Tindakan disiplin seseorang. Hanya dirender bagi pemegang izinnya; server tidak mengirim isinya
 * kepada yang lain. `onBerhenti` membuka formulir status kerja (null bila tidak boleh mengubahnya).
 */
export function BagianDisiplin({
  d,
  disiplin: { tindakan, terhapus },
  boleh,
  onBerhenti,
}: {
  d: DetailTenaga;
  disiplin: DisiplinTenaga;
  boleh: BolehDisiplin;
  onBerhenti?: () => void;
}) {
  const [terbuka, setTerbuka] = useState<Terbuka | null>(null);
  const diberhentikan = d.statusKerja !== "BERHENTI" && tindakan.some((t) => t.memberhentikan && !t.selesai);
  return (
    <Bagian
      id={ID_DISIPLIN}
      judul="Tindakan disiplin"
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
          <Kosong>Belum pernah mendapat tindakan disiplin.</Kosong>
        ) : (
          <ul className="space-y-3">
            {tindakan.map((t) => (
              <Tindakan key={t.id} t={t} boleh={boleh} buka={setTerbuka} />
            ))}
          </ul>
        )}
        {boleh.hapus && terhapus.length > 0 && (
          <details data-uji="disiplin-terhapus" className="border-t pt-4">
            <summary className="w-fit cursor-pointer rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:py-2.5">
              Yang sudah dihapus ({terhapus.length})
            </summary>
            <ul className="mt-2 divide-y">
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
          </details>
        )}
      </div>
      {terbuka && <DialogAktif t={terbuka} d={d} tutup={() => setTerbuka(null)} />}
    </Bagian>
  );
}

/** Satu catatan. Yang belum selesai disorot kuning; merah hanya untuk akibatnya pada SIP. */
function Tindakan({ t, boleh, buka }: { t: TindakanDisiplin; boleh: BolehDisiplin; buka: (t: Terbuka) => void }) {
  const { surat, selesai } = t;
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
            {selesai && <Badge variant="outline">Selesai</Badge>}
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
      {(surat || boleh.ubah) && (
        <div className="mt-3 border-t pt-2.5">
          <p className="text-[13px] text-muted-foreground">Surat keputusan</p>
          <BerkasTersimpan
            nama="Surat keputusan"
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
      <DropdownMenuContent align="end" className="w-52">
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

function DialogAktif({ t, d, tutup }: { t: Terbuka; d: DetailTenaga; tutup: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const segarkan = (pesan: string) => () => {
    toast.success(pesan);
    router.refresh();
    tutup();
  };
  const catatan = t.tindakan;
  if (t.dialog === "isi") return <DisiplinDialog tenaga={d} tindakan={catatan} onTutup={tutup} />;
  if (!catatan) return null;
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
        />
      );
    case "lihat-surat":
      return (
        <Pratinjau
          url={`${API_DISIPLIN}/berkas/${t.surat.id}`}
          gambar={t.surat.gambar}
          judul="Surat keputusan"
          keterangan={
            <>
              {sebutan}. {t.surat.nama}, diunggah oleh {t.surat.oleh}, {waktuWita(t.surat.waktu)}. Setiap kali dibuka tercatat.
            </>
          }
          onTutup={tutup}
        />
      );
    case "hapus-surat":
      return (
        <AlasanDialog
          judul="Hapus surat keputusan ini?"
          keterangan={
            <>
              <span className="wrap-anywhere">{t.surat.nama}</span>. Catatan tindakannya tetap tersimpan. Untuk menukar dengan berkas lain, pakai
              Ganti.
            </>
          }
          label="Hapus berkas"
          url={`${API_DISIPLIN}/berkas/${t.surat.id}/hapus`}
          onSelesai={segarkan("Surat keputusan dihapus")}
          onTutup={tutup}
        />
      );
  }
}
