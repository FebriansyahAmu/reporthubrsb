"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/shadcn/card";
import { useToast } from "@/components/ui/Toast";
import { apiPatch } from "@/lib/api-client";
import { BATAS_PENANDATANGAN, KOLOM_PENANDATANGAN } from "@/server/modules/komite-keperawatan/komkep.penandatangan";
import type { Penandatangan } from "@/server/modules/komite-keperawatan/komkep.pengaturan";
import { DialogIsian } from "../isian/DialogIsian";
import { KolomTeks } from "../isian/Kolom";
import { useIsian } from "../isian/useIsian";

/** Nama yang tercetak di kolom tanda tangan laporan tahunan dan surat SP-2. */
export function KartuPenandatangan({ ttd, bolehUbah }: { ttd: Penandatangan; bolehUbah: boolean }) {
  const [buka, setBuka] = useState(false);
  const { ketuaNama, ketuaNip, etikNama, etikNip, direkturNama, direkturNip } = ttd.isian;
  const orang = [
    { jabatan: "Ketua Komite Keperawatan", dipakai: "laporan tahunan, surat SP-2", nama: ketuaNama, nip: ketuaNip },
    { jabatan: "Ketua Sub Komite Etika dan Disiplin", dipakai: "surat SP-2", nama: etikNama, nip: etikNip },
    { jabatan: "Direktur", dipakai: "laporan tahunan", nama: direkturNama, nip: direkturNip },
  ];
  return (
    <Card data-uji="penandatangan">
      <CardHeader>
        <CardTitle>
          <h2>Penandatangan</h2>
        </CardTitle>
        <CardDescription>Tercetak di laporan tahunan dan surat SP-2. Yang kosong dicetak sebagai titik-titik.</CardDescription>
        {bolehUbah && ttd.siap && (
          <CardAction>
            <Button size="sm" variant="outline" className="pointer-coarse:h-11" onClick={() => setBuka(true)}>
              <Pencil data-icon="inline-start" aria-hidden />
              Ubah
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="@container">
        {ttd.siap ? (
          <dl className="grid gap-x-8 gap-y-3 @lg:grid-cols-2">
            {orang.map((o) => (
              <div key={o.jabatan}>
                <dt className="text-[13px] text-muted-foreground">
                  {o.jabatan} ({o.dipakai})
                </dt>
                <dd>
                  <span className={o.nama ? "block font-medium wrap-anywhere" : "block text-muted-foreground"}>{o.nama || "Belum diisi"}</span>
                  {o.nip && <span className="block text-[13px] text-muted-foreground tabular-nums">NIP {o.nip}</span>}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-muted-foreground">Belum bisa diisi karena tabelnya belum dibuat di basis data. Hubungi pengelola aplikasi.</p>
        )}
      </CardContent>
      {buka && <PenandatanganDialog ttd={ttd} onTutup={() => setBuka(false)} />}
    </Card>
  );
}

function PenandatanganDialog({ ttd, onTutup }: { ttd: Penandatangan; onTutup: () => void }) {
  const toast = useToast();
  const router = useRouter();
  const f = useIsian({
    awal: ttd.isian,
    kirim: async (nilai) => {
      const { berubah } = await apiPatch<{ berubah: boolean }>("/api/komite-keperawatan/pengaturan/penandatangan", { ...nilai, versi: ttd.versi });
      toast.success(berubah ? "Penandatangan disimpan" : "Tidak ada yang diubah");
      router.refresh();
      onTutup();
    },
  });
  return (
    <DialogIsian f={f} judul="Penandatangan" labelSimpan="Simpan" onTutup={onTutup} className="sm:max-w-md">
      <KolomTeks f={f} kolom="ketuaNama" label={KOLOM_PENANDATANGAN.ketuaNama} maxLength={BATAS_PENANDATANGAN.nama} petunjuk="Lengkap dengan gelarnya." />
      <KolomTeks f={f} kolom="ketuaNip" label={KOLOM_PENANDATANGAN.ketuaNip} inputMode="numeric" />
      <KolomTeks f={f} kolom="etikNama" label={KOLOM_PENANDATANGAN.etikNama} maxLength={BATAS_PENANDATANGAN.nama} petunjuk="Ketua Sub Komite Etika dan Disiplin." />
      <KolomTeks f={f} kolom="etikNip" label={KOLOM_PENANDATANGAN.etikNip} inputMode="numeric" />
      <KolomTeks f={f} kolom="direkturNama" label={KOLOM_PENANDATANGAN.direkturNama} maxLength={BATAS_PENANDATANGAN.nama} />
      <KolomTeks f={f} kolom="direkturNip" label={KOLOM_PENANDATANGAN.direkturNip} inputMode="numeric" />
    </DialogIsian>
  );
}
