"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Loader2 } from "lucide-react";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger } from "@/components/shadcn/select";

/** Pindah tahun lewat alamat (`?tahun=`). `ket` = keterangan kecil di sebelah tahunnya; `saring` = parameter lain yang ikut dibawa. */
export function PilihTahun({
  path,
  tahun,
  daftar,
  saring,
}: {
  path: string;
  tahun: number;
  daftar: readonly { tahun: number; ket: string }[];
  saring?: Record<string, string>;
}) {
  const router = useRouter();
  const [menunggu, mulai] = useTransition();
  const Ikon = menunggu ? Loader2 : CalendarDays;
  return (
    <Select value={String(tahun)} onValueChange={(v) => v && Number(v) !== tahun && mulai(() => router.push(`${path}?${new URLSearchParams({ tahun: v, ...saring })}`))}>
      <SelectTrigger size="sm" aria-label={`Tahun: ${tahun}`} data-uji="tahun" className="bg-background font-medium tabular-nums pointer-coarse:data-[size=sm]:h-11">
        <Ikon className={menunggu ? "size-3.5 animate-spin motion-reduce:animate-none" : "size-3.5 text-muted-foreground"} aria-hidden />
        {tahun}
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="end" className="tema-netral w-auto min-w-44">
        <SelectGroup>
          {daftar.map((t) => (
            <SelectItem key={t.tahun} value={String(t.tahun)} className="tabular-nums pointer-coarse:py-2.5">
              <span className="font-medium">{t.tahun}</span>
              <span className="text-xs text-muted-foreground">{t.ket}</span>
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
