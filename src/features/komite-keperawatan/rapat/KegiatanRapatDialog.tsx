"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Link2 } from "lucide-react";
import { Checkbox } from "@/components/shadcn/checkbox";
import { useToast } from "@/components/ui/Toast";
import { apiPatch } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { NAMA_BULAN } from "@/server/modules/komite-keperawatan/komkep.proker.aturan";
import type { PilihanJadwal, RapatTampil } from "@/server/modules/komite-keperawatan/komkep.rapat.service";
import { DialogIsian } from "../isian/DialogIsian";
import { bentrokVersi, useKirim } from "../isian/useKirim";
import { LencanaKeadaan, TandaKelompok } from "../program-kerja/bagian";
import { API_RAPAT } from "./tampilan";

/** Memilih jadwal program kerja yang dijalankan rapat ini; bulan rapatnya di paling atas. */
export function KegiatanRapatDialog({ rapat: r, pilihan, onTutup }: { rapat: RapatTampil; pilihan: PilihanJadwal[]; onTutup: () => void }) {
  const id = useId();
  const toast = useToast();
  const router = useRouter();
  // Selisihnya saja, supaya tetap benar bila daftarnya dimuat ulang.
  const [ubah, setUbah] = useState<ReadonlyMap<string, boolean>>(new Map());
  const terpilih = (p: PilihanJadwal) => ubah.get(p.jadwalId) ?? p.terpasang;
  const beda = pilihan.filter((p) => terpilih(p) !== p.terpasang).length;
  const f = useKirim({
    kotor: beda > 0,
    kirim: async () => {
      const jadwal = pilihan.filter(terpilih).map((p) => p.jadwalId);
      const { berubah } = await apiPatch<{ berubah: boolean }>(`${API_RAPAT}/${r.id}/kegiatan`, { jadwal, versi: r.versi });
      toast.success(berubah ? "Hubungan ke program kerja disimpan" : "Tidak ada yang diubah");
      router.refresh();
      onTutup();
    },
    galatLain: (e) => {
      if (!bentrokVersi(e)) return undefined;
      router.refresh();
      return "Rapat ini baru saja diubah orang lain. Pilihan Anda masih ada; periksa, lalu simpan lagi.";
    },
  });
  const bulanRapat = Number(r.tanggal.slice(5, 7));
  const perBulan = [...Map.groupBy(pilihan, (p) => p.bulan)].sort(([a], [b]) => (a === bulanRapat ? -1 : b === bulanRapat ? 1 : a - b));

  return (
    <DialogIsian
      f={f}
      judul="Hubungkan ke program kerja"
      ikon={Link2}
      keterangan="Pilih jadwal kegiatan yang dijalankan lewat rapat ini. Tanggal pelaksanaannya terisi dari rapat, dan berkas rapat ikut dihitung di sana."
      labelSimpan="Simpan"
      onTutup={onTutup}
      className="tema-netral max-h-[min(44rem,calc(100dvh-2rem))] sm:max-w-xl"
    >
      <div className="overflow-hidden rounded-lg border">
        {perBulan.map(([bulan, isi]) => (
          <fieldset key={bulan} className="not-last:border-b">
            <legend className="float-left w-full border-b bg-muted px-3 py-1.5 text-[13px] font-semibold">
              {NAMA_BULAN[bulan - 1]}
              {bulan === bulanRapat && <span className="font-normal text-muted-foreground"> (bulan rapat ini)</span>}
            </legend>
            <ul className="clear-both divide-y">
              {isi.map((p) => (
                <li key={p.jadwalId}>
                  <label
                    htmlFor={`${id}-${p.jadwalId}`}
                    className={cn("flex items-start gap-2.5 px-3 py-2 has-data-checked:bg-primary/5 pointer-coarse:py-3", p.rapatLain ? "cursor-not-allowed" : "cursor-pointer hover:bg-muted/60")}
                  >
                    <Checkbox
                      id={`${id}-${p.jadwalId}`}
                      checked={terpilih(p)}
                      disabled={p.rapatLain}
                      onCheckedChange={(v) => setUbah((m) => new Map(m).set(p.jadwalId, v))}
                      className="mt-0.5 bg-background"
                    />
                    <span className="min-w-0 flex-1">
                      <span className={cn("block leading-snug wrap-anywhere", p.rapatLain && "text-muted-foreground")}>{p.nama}</span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
                        <TandaKelompok kelompok={p.kelompok} singkat />
                        {p.rapatLain && "Sudah terhubung ke rapat lain"}
                      </span>
                    </span>
                    <LencanaKeadaan jadwal={{ keadaan: p.keadaan, disamarkan: false }} />
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        ))}
      </div>
    </DialogIsian>
  );
}
