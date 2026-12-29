"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, CircleAlert, EllipsisVertical, FilePenLine, Lock, Plus, RotateCcw, Trash2, TriangleAlert, Undo2 } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/shadcn/dropdown-menu";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { STATUS_KERJA } from "@/server/modules/komite-keperawatan/komkep.constants";
import {
  JALUR_DISIPLIN,
  KATEGORI_PELANGGARAN,
  KEADAAN_TINDAKAN,
  sifatJenis,
  TINGKAT_DISIPLIN,
  type KeadaanTindakan,
} from "@/server/modules/komite-keperawatan/komkep.disiplin.constants";
import type { DisiplinTenaga, TindakanDisiplin } from "@/server/modules/komite-keperawatan/komkep.disiplin.service";
import type { BolehDisiplin } from "@/server/modules/komite-keperawatan/komkep.jaga";
import type { BerkasIzin, DetailTenaga } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { AlasanDialog } from "../AlasanDialog";
import { BerkasTersimpan } from "../berkas/BerkasTersimpan";
import { Pratinjau } from "../berkas/Pratinjau";
import { kirimBerkas } from "../berkas/useBerkas";
import { Bagian, Kosong, Rinci } from "../detail/bagian";
import { PulihkanTombol } from "../PulihkanTombol";
import { sisaWaktu, tanggalPanjang, waktuWita } from "../tampilan";
import { API_DISIPLIN, DisiplinDialog } from "./DisiplinDialog";

export const ID_DISIPLIN = "tindakan-disiplin";

type Terbuka =
  | { dialog: "isi"; tindakan?: TindakanDisiplin }
  | { dialog: "cabut" | "berlakukan" | "hapus"; tindakan: TindakanDisiplin }
  | { dialog: "lihat-surat" | "hapus-surat"; tindakan: TindakanDisiplin; surat: BerkasIzin };

/** Garis di tepi kiri dan lencana tiap keadaan. Merah tidak dipakai: merah untuk masalah SIP. */
const GAYA: Record<KeadaanTindakan, { garis: string; lencana: "warning" | "info" | "outline" }> = {
  BERLAKU: { garis: "border-l-warning", lencana: "warning" },
  BELUM: { garis: "border-l-brand", lencana: "info" },
  SELESAI: { garis: "border-l-border-strong", lencana: "outline" },
  DICABUT: { garis: "border-l-border", lencana: "outline" },
};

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
  const berhenti = d.statusKerja === "BERHENTI" ? undefined : tindakan.find((t) => t.memberhentikan && t.keadaan !== "DICABUT");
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
        {berhenti && (
          <div data-uji="tawaran-berhenti" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-warning-soft px-3 py-2 text-warning-ink">
            <TriangleAlert className="size-4 shrink-0" aria-hidden />
            <p className="min-w-0 flex-1 basis-56">
              {berhenti.keadaan === "BELUM"
                ? `Pemberhentiannya berlaku mulai ${tanggalPanjang(berhenti.mulai)}. Ubah status kerjanya setelah tanggal itu.`
                : `Pemberhentiannya sudah berlaku, tetapi status kerjanya masih "${STATUS_KERJA[d.statusKerja]}".`}
            </p>
            {onBerhenti && berhenti.keadaan !== "BELUM" && (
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
              <Tindakan key={t.id} t={t} hariIni={d.hariIni} boleh={boleh} buka={setTerbuka} />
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
                    {t.sebutan}
                    <span className="text-muted-foreground">, keputusan {tanggalPanjang(t.tanggalSk)}</span>
                  </p>
                  <PulihkanTombol url={`${API_DISIPLIN}/${t.id}/pulihkan`} apa={t.sebutan} />
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
      {terbuka && <DialogAktif t={terbuka} d={d} boleh={boleh} tutup={() => setTerbuka(null)} />}
    </Bagian>
  );
}

function masaTertulis(t: TindakanDisiplin, hariIni: string): string {
  if (t.masa === "SEKALI") return `Berlaku ${tanggalPanjang(t.mulai)}`;
  if (t.masa === "MENETAP") return `Menetap sejak ${tanggalPanjang(t.mulai)}`;
  const sisa = t.keadaan === "BERLAKU" ? ` (${sisaWaktu(hariIni, t.sampai!).toLowerCase()})` : "";
  return `${tanggalPanjang(t.mulai)} sampai ${tanggalPanjang(t.sampai!)}${sisa}`;
}

function Tindakan({ t, hariIni, boleh, buka }: { t: TindakanDisiplin; hariIni: string; boleh: BolehDisiplin; buka: (t: Terbuka) => void }) {
  const { surat } = t;
  const { garis, lencana } = GAYA[t.keadaan];
  const dicabut = t.keadaan === "DICABUT";
  const henti = sifatJenis(t.jenis)?.henti;
  // Teguran lisan memang tidak bersurat: tidak ada yang perlu dilengkapi.
  const lisan = t.jenis === "TEGURAN_LISAN";
  return (
    <li data-tindakan={t.id} data-keadaan={t.keadaan} className={cn("rounded-lg border border-l-4 px-3.5 py-3", garis)}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className={cn("font-medium wrap-anywhere", dicabut && "text-muted-foreground")}>{t.sebutan}</h3>
            <Badge variant={lencana}>{KEADAAN_TINDAKAN[t.keadaan]}</Badge>
            {!surat && !lisan && !dicabut && (
              <Badge variant="warning">
                <CircleAlert aria-hidden />
                Surat belum diunggah
              </Badge>
            )}
          </div>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {JALUR_DISIPLIN[t.jalur]}
            {t.tingkat && `, tingkat ${TINGKAT_DISIPLIN[t.tingkat].toLowerCase()}`}
          </p>
        </div>
        {(boleh.ubah || boleh.hapus) && <MenuTindakan t={t} boleh={boleh} buka={buka} />}
      </div>

      <p className="mt-2 tabular-nums">{masaTertulis(t, hariIni)}</p>
      {henti && t.keadaan === "BERLAKU" && (
        <p className="mt-1 flex items-start gap-1.5 text-[13px] text-danger-ink">
          <Ban className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {henti === "STR"
            ? "Selama STR dinonaktifkan, SIP-nya dihitung tidak berlaku."
            : "SIP-nya dihitung tidak berlaku sampai SIP baru yang terbit sesudahnya dicatat, lengkap dengan tanggal terbitnya."}
        </p>
      )}
      {t.dicabut && (
        <p className="mt-1 text-[13px] wrap-anywhere text-muted-foreground">
          Ditandai dicabut {waktuWita(t.dicabut.waktu)}. Alasan: {t.dicabut.alasan}
        </p>
      )}

      <dl className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-x-4 gap-y-2.5">
        {(t.nomorSk || !lisan) && (
          <Rinci label="Nomor surat">
            <span className="tabular-nums wrap-anywhere">{t.nomorSk}</span>
          </Rinci>
        )}
        <Rinci label="Tanggal keputusan">{tanggalPanjang(t.tanggalSk)}</Rinci>
        <Rinci label="Penetap">{t.penetap}</Rinci>
        <Rinci label="Kategori pelanggaran">{KATEGORI_PELANGGARAN[t.kategori]}</Rinci>
        {t.uraian && (
          <Rinci label="Uraian" className="col-span-full">
            <span className="whitespace-pre-line">{t.uraian}</span>
          </Rinci>
        )}
        <Rinci label="Surat keputusan" className="col-span-full">
          <BerkasTersimpan
            nama="Surat keputusan"
            milik={`${t.sebutan}, ${tanggalPanjang(t.tanggalSk)}`}
            berkas={surat}
            kirim={(siap, maju) => kirimBerkas(`${API_DISIPLIN}/${t.id}/berkas`, siap, maju)}
            boleh={boleh}
            onLihat={() => surat && buka({ dialog: "lihat-surat", tindakan: t, surat })}
            onHapus={() => surat && buka({ dialog: "hapus-surat", tindakan: t, surat })}
          />
        </Rinci>
      </dl>
    </li>
  );
}

const BUTIR = "gap-2 pointer-coarse:py-2.5";

function MenuTindakan({ t, boleh, buka }: { t: TindakanDisiplin; boleh: BolehDisiplin; buka: (t: Terbuka) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button size="icon-sm" variant="ghost" aria-label={`Pilihan untuk ${t.sebutan}`} className="-mr-1.5 shrink-0 text-muted-foreground pointer-coarse:size-11">
            <EllipsisVertical aria-hidden />
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-48">
        {boleh.ubah && t.dicabut && (
          <DropdownMenuItem className={BUTIR} onClick={() => buka({ dialog: "berlakukan", tindakan: t })}>
            <RotateCcw aria-hidden />
            Berlakukan lagi
          </DropdownMenuItem>
        )}
        {boleh.ubah && !t.dicabut && (
          <>
            <DropdownMenuItem className={BUTIR} onClick={() => buka({ dialog: "isi", tindakan: t })}>
              <FilePenLine aria-hidden />
              Perbaiki
            </DropdownMenuItem>
            <DropdownMenuItem className={BUTIR} onClick={() => buka({ dialog: "cabut", tindakan: t })}>
              <Undo2 aria-hidden />
              Tandai dicabut
            </DropdownMenuItem>
          </>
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

function DialogAktif({ t, d, boleh, tutup }: { t: Terbuka; d: DetailTenaga; boleh: BolehDisiplin; tutup: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const segarkan = (pesan: string) => () => {
    toast.success(pesan);
    router.refresh();
    tutup();
  };
  const tindakan = t.tindakan;
  if (t.dialog === "isi") return <DisiplinDialog tenaga={d} tindakan={tindakan} bolehUnggah={boleh.ubah} onTutup={tutup} />;
  if (!tindakan) return null;
  const { sebutan } = tindakan;
  const url = `${API_DISIPLIN}/${tindakan.id}`;
  switch (t.dialog) {
    case "cabut":
      return (
        <AlasanDialog
          judul="Tandai tindakan ini dicabut?"
          keterangan={
            <>
              {sebutan}. Untuk keputusan yang dibatalkan pejabat, misalnya keberatannya dikabulkan. Catatannya tetap ada, tetapi tidak dihitung
              lagi.
            </>
          }
          label="Tandai dicabut"
          url={`${url}/cabut`}
          versi={tindakan.versi}
          onSelesai={segarkan("Tindakan ditandai dicabut")}
          onTutup={tutup}
        />
      );
    case "berlakukan":
      return (
        <AlasanDialog
          judul="Berlakukan lagi tindakan ini?"
          keterangan={<>{sebutan}. Hanya bila tanda dicabutnya keliru. Tindakannya dihitung lagi menurut masa berlakunya.</>}
          label="Berlakukan lagi"
          url={`${url}/berlakukan`}
          versi={tindakan.versi}
          onSelesai={segarkan("Tindakan diberlakukan lagi")}
          onTutup={tutup}
        />
      );
    case "hapus":
      return (
        <AlasanDialog
          judul="Hapus tindakan ini?"
          keterangan={<>{sebutan}. Hapus hanya bila salah catat. Untuk keputusan yang dibatalkan pejabat, pakai Tandai dicabut.</>}
          label="Hapus"
          url={`${url}/hapus`}
          versi={tindakan.versi}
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
