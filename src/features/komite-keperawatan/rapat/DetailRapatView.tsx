"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { Card } from "@/components/shadcn/card";
import { useToast } from "@/components/ui/Toast";
import { apiPost } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import type { PilihanJadwal, PilihanTenaga, RapatTampil, SalinanPeserta, TindakTampil } from "@/server/modules/komite-keperawatan/komkep.rapat.service";
import { AlasanDialog } from "../AlasanDialog";
import { DaftarRiwayat } from "../DaftarRiwayat";
import { pesanSimpan } from "../isian/useKirim";
import type { BolehKegiatan } from "../program-kerja/tampilan";
import { KartuBagian } from "./KartuBagian";
import { BarisTindak } from "./BarisTindak";
import { HasilDialog } from "./HasilDialog";
import { KartuDokumen } from "./KartuDokumen";
import { KartuHasil } from "./KartuHasil";
import { KartuKegiatan } from "./KartuKegiatan";
import { KartuPeserta } from "./KartuPeserta";
import { KegiatanRapatDialog } from "./KegiatanRapatDialog";
import { KepalaRapat } from "./KepalaRapat";
import { LangkahRapat } from "./LangkahRapat";
import { PesertaDialog } from "./PesertaDialog";
import { RapatUbahDialog } from "./RapatUbahDialog";
import { TindakDialog } from "./TindakDialog";
import { API_RAPAT } from "./tampilan";

type Buka = { apa: "ubah" | "batal" | "buka" | "peserta" | "kegiatan" } | { apa: "tindak"; tindak: TindakTampil };

/** Bahan formulir; kosong bagi yang tidak boleh mengubah. */
export type BahanRapat = { tenaga: PilihanTenaga[]; salinan: SalinanPeserta | null; jadwal: PilihanJadwal[] };

/** Satu rapat: keadaannya, hasil, tindak lanjut, peserta, dokumen, dan kegiatan yang dijalankannya. */
export function DetailRapatView({ rapat: r, bahan, boleh }: { rapat: RapatTampil; bahan: BahanRapat; boleh: BolehKegiatan }) {
  const router = useRouter();
  const toast = useToast();
  const sp = useSearchParams();
  const [buka, setBuka] = useState<Buka | null>(null);
  const [riwayat, setRiwayat] = useState(false);
  const [menetapkan, setMenetapkan] = useState(false);
  const tutup = () => setBuka(null);

  const bolehUbah = boleh.ubah && r.bolehKelola;
  const terbuka = bolehUbah && !r.ditetapkan && !r.dibatalkan;
  // `?isi=1` dari daftar rapat: formulirnya langsung terbuka, dan tidak terbuka lagi setelah ditutup.
  const isi = terbuka && sp.get("isi") === "1";
  const aturIsi = (b: boolean) => window.history.replaceState(null, "", b ? "?isi=1" : window.location.pathname);

  async function tetapkan() {
    if (menetapkan) return;
    setMenetapkan(true);
    try {
      await apiPost(`${API_RAPAT}/${r.id}/tetapkan`, { versi: r.versi });
      toast.success("Notula ditetapkan", "Isinya terkunci. Cetak, tanda tangani, lalu unggah pindaiannya.");
    } catch (e) {
      toast.error("Notula belum ditetapkan", pesanSimpan(e));
    }
    router.refresh();
    setMenetapkan(false);
  }

  const nomor = new Map(r.agenda.map((a, i) => [a.id, i + 1]));

  return (
    <div className="@container space-y-4">
      <KepalaRapat
        rapat={r}
        bolehUbah={bolehUbah}
        bolehCetak={boleh.cetak}
        onUbah={() => setBuka({ apa: "ubah" })}
        onBatal={() => setBuka({ apa: "batal" })}
        onBuka={() => setBuka({ apa: "buka" })}
      />
      <LangkahRapat rapat={r} bolehUbah={terbuka} onHasil={() => aturIsi(true)} onPeserta={() => setBuka({ apa: "peserta" })} onTetapkan={() => void tetapkan()} />

      <div className="grid items-start gap-4 @4xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <KartuHasil rapat={r} />
          {(r.tindak.length > 0 || r.ditetapkan) && (
            <KartuBagian judul="Tindak lanjut" uji="tindak" className={r.tindak.length > 0 ? "pb-0" : undefined}>
              {r.tindak.length === 0 ? (
                <p className="px-(--card-spacing) text-muted-foreground">Tidak ada tindak lanjut dari rapat ini.</p>
              ) : (
                <ul className="divide-y border-t">
                  {r.tindak.map((t) => (
                    <BarisTindak
                      key={t.id}
                      tindak={t}
                      hariIni={r.hariIni}
                      butir={t.agendaId ? nomor.get(t.agendaId) : undefined}
                      onCatat={bolehUbah && !r.dibatalkan ? () => setBuka({ apa: "tindak", tindak: t }) : undefined}
                    />
                  ))}
                </ul>
              )}
            </KartuBagian>
          )}
          <Card className="gap-0 py-0">
            <Button variant="ghost" aria-expanded={riwayat} className="h-11 w-full justify-between rounded-none px-4 text-base font-medium" onClick={() => setRiwayat((b) => !b)}>
              Riwayat
              <ChevronDown className={cn("text-muted-foreground transition-transform motion-reduce:transition-none", riwayat && "rotate-180")} aria-hidden />
            </Button>
            {/* Kunci ikut versi dan berkasnya: riwayat dimuat ulang setelah ada perubahan. */}
            {riwayat && (
              <DaftarRiwayat
                key={[r.versi, ...r.dokumen.map((d) => `${d.id}.${d.versi}`), ...r.tindak.map((t) => t.versi)].join()}
                url={`${API_RAPAT}/${r.id}/riwayat`}
                className="mt-2 mr-4 mb-4 ml-5"
              />
            )}
          </Card>
        </div>
        <div className="min-w-0 space-y-4">
          <KartuPeserta rapat={r} onAtur={terbuka ? () => setBuka({ apa: "peserta" }) : undefined} />
          <KartuDokumen rapat={r} boleh={boleh} />
          {!r.dibatalkan && <KartuKegiatan rapat={r} adaPilihan={bahan.jadwal.length > 0} onAtur={bolehUbah ? () => setBuka({ apa: "kegiatan" }) : undefined} />}
        </div>
      </div>

      {isi && <HasilDialog rapat={r} onTutup={() => aturIsi(false)} />}
      {buka?.apa === "ubah" && <RapatUbahDialog rapat={r} disiplin={boleh.disiplin} onTutup={tutup} />}
      {buka?.apa === "peserta" && <PesertaDialog rapat={r} tenaga={bahan.tenaga} salinan={bahan.salinan} onTutup={tutup} />}
      {buka?.apa === "kegiatan" && <KegiatanRapatDialog rapat={r} pilihan={bahan.jadwal} onTutup={tutup} />}
      {buka?.apa === "tindak" && <TindakDialog tindak={buka.tindak} tanggalRapat={r.tanggal} hariIni={r.hariIni} onTutup={tutup} />}
      {(buka?.apa === "batal" || buka?.apa === "buka") && (
        <AlasanDialog
          key={buka.apa}
          judul={buka.apa === "batal" ? "Batalkan rapat ini?" : "Buka notula ini?"}
          keterangan={
            buka.apa === "batal"
              ? `Rapatnya tetap tercatat sebagai dibatalkan dan tidak bisa dibuka lagi.${r.kegiatan.length > 0 ? " Hubungannya ke program kerja dilepas." : ""}`
              : "Isinya bisa diubah lagi sampai ditetapkan kembali. Salinan notula yang sekarang tetap ada di riwayat."
          }
          label={buka.apa === "batal" ? "Batalkan rapat" : "Buka notula"}
          url={`${API_RAPAT}/${r.id}/${buka.apa}`}
          versi={r.versi}
          className="tema-netral"
          onSelesai={() => {
            toast.success(buka.apa === "batal" ? "Rapat dibatalkan" : "Notula dibuka");
            router.refresh();
            tutup();
          }}
          onTutup={tutup}
        />
      )}
    </div>
  );
}
