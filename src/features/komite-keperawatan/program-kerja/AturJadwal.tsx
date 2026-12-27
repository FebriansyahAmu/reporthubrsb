"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, CircleAlert, Loader2, Lock } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { Toggle } from "@/components/shadcn/toggle";
import { useToast } from "@/components/ui/Toast";
import { apiPatch, pesanGalat } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { ALASAN_MIN } from "@/server/modules/komite-keperawatan/komkep.constants";
import { keTeksBulan, NAMA_BULAN } from "@/server/modules/komite-keperawatan/komkep.proker.aturan";
import type { ProkerTampil } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { berisi } from "./jadwal";
import { KerangkaJadwal } from "./KerangkaJadwal";
import { API_PROKER, dimintaAlasan, warnaKelompok } from "./tampilan";

/**
 * Mode mengatur bulan semua kegiatan sekaligus: klik kotaknya, simpan sekali. Yang dipakai
 * sebagai pembanding adalah keadaan saat mode ini dibuka, jadi perubahan orang lain
 * sementara itu ditolak server, bukan tertimpa.
 */
export function AturJadwal({ data: terbaru, onSelesai }: { data: ProkerTampil; onSelesai: () => void }) {
  const id = useId();
  const toast = useToast();
  const router = useRouter();
  const [data] = useState(terbaru);
  const [awal] = useState(() => new Map(data.kegiatan.map((k) => [k.id, keTeksBulan(k.jadwal.map((j) => j.bulan))])));
  const [bulan, setBulan] = useState(() => new Map(data.kegiatan.map((k) => [k.id, k.jadwal.map((j) => j.bulan)])));
  const [alasan, setAlasan] = useState("");
  const [galat, setGalat] = useState("");
  const [sibuk, setSibuk] = useState(false);
  // Bisa ditetapkan orang lain selagi mode ini terbuka: server lalu meminta alasannya.
  const [wajibAlasan, setWajibAlasan] = useState(data.ditetapkan !== null);

  const berubah = data.kegiatan.filter((k) => keTeksBulan(bulan.get(k.id)!) !== awal.get(k.id));
  const kosong = data.kegiatan.find((k) => bulan.get(k.id)!.length === 0);

  useEffect(() => {
    if (berubah.length === 0) return;
    const tahan = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", tahan);
    return () => window.removeEventListener("beforeunload", tahan);
  }, [berubah.length]);

  const alih = (kegiatanId: string, b: number, pasang: boolean) => {
    setGalat("");
    setBulan((m) => {
      const lain = m.get(kegiatanId)!.filter((x) => x !== b);
      return new Map(m).set(kegiatanId, pasang ? [...lain, b] : lain);
    });
  };

  async function simpan(e: FormEvent) {
    e.preventDefault();
    if (sibuk) return;
    if (berubah.length === 0) return onSelesai();
    if (kosong) return setGalat(`Pilih paling sedikit satu bulan untuk "${kosong.nama}", atau hapus kegiatannya dari menu di ujung barisnya.`);
    if (wajibAlasan && alasan.trim().length < ALASAN_MIN) {
      document.getElementById(`${id}-alasan`)?.focus();
      return setGalat(`Tulis alasan perubahannya, paling sedikit ${ALASAN_MIN} huruf.`);
    }
    setSibuk(true);
    setGalat("");
    try {
      const { berubah: n } = await apiPatch<{ berubah: number }>(`${API_PROKER}/${data.tahun}/jadwal`, {
        kegiatan: berubah.map((k) => ({ id: k.id, versi: k.versi, bulan: keTeksBulan(bulan.get(k.id)!) })),
        alasan,
      });
      toast.success("Jadwal disimpan", `${n} kegiatan diubah.`);
      router.refresh();
      onSelesai();
    } catch (err) {
      if (dimintaAlasan(err)) setWajibAlasan(true);
      setGalat(pesanGalat(err, "Server tidak bisa dihubungi. Coba simpan lagi."));
      setSibuk(false);
    }
  }

  return (
    <form onSubmit={simpan} noValidate data-uji="atur-jadwal">
      <p className="border-b bg-primary/7 px-4 py-2.5 text-[13px]">
        Klik kotak untuk memasang atau melepas bulan. <Lock className="inline size-3 align-[-1px]" aria-label="Gembok" /> berarti sudah ada catatan atau
        berkasnya, jadi tidak bisa dilepas.
      </p>
      <KerangkaJadwal
        data={data}
        keterangan={`Mengatur bulan pelaksanaan kegiatan ${data.tahun}`}
        sel={(k, b) => {
          const j = k.jadwal.find((x) => x.bulan === b);
          const terkunci = !k.bolehUbah || (j !== undefined && berisi(j));
          const pasang = bulan.get(k.id)!.includes(b);
          const beda = pasang !== (j !== undefined);
          return (
            <Toggle
              pressed={pasang}
              disabled={terkunci || sibuk}
              onPressedChange={(v) => alih(k.id, b, v)}
              aria-label={`${k.nama}, ${NAMA_BULAN[b - 1]}${terkunci && pasang ? ", tidak bisa dilepas" : ""}`}
              className="group/alih grid h-auto min-h-10 w-full min-w-0 place-items-center p-0 hover:bg-transparent aria-pressed:bg-transparent disabled:opacity-100 pointer-coarse:min-h-11"
            >
              <span
                style={warnaKelompok(k.kelompok)}
                className={cn(
                  "grid size-6 place-items-center rounded-md border transition-colors",
                  pasang ? "border-(--warna) bg-(--warna) text-white" : "border-input bg-background group-hover/alih:border-(--warna) group-hover/alih:bg-(--warna)/12",
                  terkunci && (pasang ? "opacity-45" : "border-transparent bg-transparent"),
                  beda && "ring-2 ring-warning ring-offset-1 ring-offset-card",
                )}
              >
                {pasang && (terkunci ? <Lock className="size-3!" aria-hidden /> : <Check className="size-3.5!" strokeWidth={3} aria-hidden />)}
              </span>
            </Toggle>
          );
        }}
        akhir={(k) => <span className="text-[13px] text-muted-foreground tabular-nums">{bulan.get(k.id)!.length} bulan</span>}
        jumlah={{
          label: "Rencana per bulan",
          isi: (b) => data.kegiatan.filter((k) => bulan.get(k.id)!.includes(b)).length,
          total: [...bulan.values()].reduce((n, b) => n + b.length, 0),
        }}
      />
      <div className="sticky bottom-0 z-20 flex flex-wrap items-center gap-2 border-t bg-card px-4 py-3">
        {galat && (
          <p role="alert" className="flex w-full gap-2 text-[13px] text-danger-ink">
            <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {galat}
          </p>
        )}
        <p role="status" className="text-[13px] tabular-nums">
          {berubah.length === 0 ? "Belum ada yang diubah" : `${berubah.length} kegiatan diubah`}
        </p>
        {wajibAlasan && berubah.length > 0 && (
          <div className="flex min-w-64 flex-1 items-center gap-2">
            <label htmlFor={`${id}-alasan`} className="text-[13px] font-medium whitespace-nowrap">
              Alasan
            </label>
            <Input
              id={`${id}-alasan`}
              value={alasan}
              required
              maxLength={300}
              autoComplete="off"
              placeholder="Mengapa jadwalnya berubah"
              className="h-7 text-[13px] pointer-coarse:h-11"
              onChange={(e) => setAlasan(e.target.value)}
            />
          </div>
        )}
        <div className="ml-auto flex gap-2">
          <Button size="sm" variant="outline" className="pointer-coarse:h-11" disabled={sibuk} onClick={onSelesai}>
            Batal
          </Button>
          <Button type="submit" size="sm" className="pointer-coarse:h-11" disabled={sibuk || berubah.length === 0} focusableWhenDisabled>
            {sibuk && <Loader2 data-icon="inline-start" className="animate-spin motion-reduce:animate-none" aria-hidden />}
            Simpan jadwal
          </Button>
        </div>
      </div>
    </form>
  );
}
