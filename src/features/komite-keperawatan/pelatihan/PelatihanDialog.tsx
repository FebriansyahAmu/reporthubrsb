"use client";

import { useRouter } from "next/navigation";
import { GraduationCap } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/shadcn/radio-group";
import { useToast } from "@/components/ui/Toast";
import { apiPatch, apiPost } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { namaMirip, namaSama } from "@/server/modules/komite-keperawatan/komkep.pelatihan.aturan";
import { ARTI_PRIORITAS, BATAS_PELATIHAN, BELUM_DINILAI, DAFTAR_PRIORITAS, UNTUK } from "@/server/modules/komite-keperawatan/komkep.pelatihan.constants";
import { isianPelatihan, KOLOM_PELATIHAN, labelNilaiPelatihan, PELATIHAN_KOSONG, type IsianPelatihan } from "@/server/modules/komite-keperawatan/komkep.pelatihan.isian";
import type { PelatihanTampil } from "@/server/modules/komite-keperawatan/komkep.pelatihan.service";
import { DialogIsian } from "../isian/DialogIsian";
import { Kolom, KolomParagraf, KolomRadio, KolomTeks } from "../isian/Kolom";
import { useIsian, type KontrolIsian } from "../isian/useIsian";
import { LencanaPrioritas } from "./bagian";
import { API_PELATIHAN } from "./tampilan";

/** Menambah atau mengubah satu pelatihan. `lain` = nama pelatihan lain, untuk mencegah yang ganda. */
export function PelatihanDialog({
  pelatihan: lama,
  lain,
  onTersimpan,
  onTutup,
}: {
  pelatihan?: PelatihanTampil;
  lain: readonly string[];
  onTersimpan?: (id: string) => void;
  onTutup: () => void;
}) {
  const toast = useToast();
  const router = useRouter();
  const f = useIsian<IsianPelatihan>({
    awal: lama ? isianPelatihan(lama) : PELATIHAN_KOSONG,
    versi: lama?.versi,
    teksNilai: labelNilaiPelatihan,
    kirim: async (nilai, versi) => {
      if (lama) {
        const { berubah } = await apiPatch<{ berubah: boolean }>(`${API_PELATIHAN}/${lama.id}`, { ...nilai, versi });
        toast.success(berubah ? "Pelatihan disimpan" : "Tidak ada yang diubah");
      } else {
        const { id } = await apiPost<{ id: string }>(API_PELATIHAN, nilai);
        toast.success("Pelatihan ditambahkan", nilai.nama.trim());
        onTersimpan?.(id);
      }
      router.refresh();
      onTutup();
    },
  });
  const sama = lain.find((n) => namaSama(n, f.nilai.nama));
  const mirip = sama ? [] : namaMirip(f.nilai.nama, lain);

  return (
    <DialogIsian
      f={f}
      judul={lama ? "Ubah pelatihan" : "Tambah pelatihan"}
      ikon={GraduationCap}
      keterangan={lama ? undefined : "Pesertanya ditambahkan setelah ini."}
      labelSimpan={lama ? "Simpan" : "Tambah"}
      fokus="nama"
      onTutup={onTutup}
      className="tema-netral sm:max-w-lg"
    >
      <KolomTeks
        f={f}
        kolom="nama"
        label={KOLOM_PELATIHAN.nama}
        wajib
        maxLength={BATAS_PELATIHAN.nama}
        petunjuk={
          sama ? (
            <span className="text-warning-ink">Sudah ada pelatihan bernama &ldquo;{sama}&rdquo;.</span>
          ) : (
            mirip.length > 0 && (
              <>
                Mirip dengan yang sudah ada: <span className="font-medium text-foreground">{mirip.join(", ")}</span>
              </>
            )
          )
        }
      />
      <KolomRadio f={f} kolom="untuk" label={KOLOM_PELATIHAN.untuk} wajib opsi={UNTUK} />
      <KolomPrioritas f={f} wajib={!lama || lama.prioritas !== null} />
      <KolomParagraf
        f={f}
        kolom="keterangan"
        label={KOLOM_PELATIHAN.keterangan}
        maxLength={BATAS_PELATIHAN.keterangan}
        petunjuk="Boleh kosong. Contoh: kuota 1 perawat dan 1 bidan."
      />
    </DialogIsian>
  );
}

/** Tiga tingkat beserta artinya, supaya setiap orang menilainya dengan ukuran yang sama. */
function KolomPrioritas({ f, wajib }: { f: KontrolIsian<IsianPelatihan>; wajib: boolean }) {
  return (
    <Kolom f={f} kolom="prioritas" label={KOLOM_PELATIHAN.prioritas} wajib={wajib} grup petunjuk={!wajib && !f.nilai.prioritas && `${BELUM_DINILAI}. Pilih bila sudah ditentukan.`}>
      {({ id, ...a }, idLabel) => (
        <RadioGroup {...a} aria-labelledby={idLabel} aria-required={wajib} name={id} value={f.nilai.prioritas} onValueChange={(v) => f.ubah("prioritas", String(v))} className="flex flex-col gap-1.5">
          {DAFTAR_PRIORITAS.map((p) => (
            <label
              key={p}
              className={cn(
                "group/field-label flex cursor-pointer items-start gap-2.5 rounded-lg border border-input bg-background px-3 py-2 transition-colors hover:bg-muted pointer-coarse:py-3",
                "has-data-checked:border-primary/60 has-data-checked:bg-primary/5 has-focus-visible:border-ring has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                a["aria-invalid"] && "border-destructive",
              )}
            >
              <RadioGroupItem value={p} className="mt-0.5" />
              <span className="flex min-w-0 flex-col gap-1 @sm:flex-row @sm:gap-2.5">
                <span className="w-21 shrink-0">
                  <LencanaPrioritas prioritas={p} />
                </span>
                <span className="text-[13px] leading-snug text-muted-foreground">{ARTI_PRIORITAS[p]}</span>
              </span>
            </label>
          ))}
        </RadioGroup>
      )}
    </Kolom>
  );
}
