"use client";

import { useId, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Loader2, Presentation, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/shadcn/button";
import { cn } from "@/lib/cn";
import { PROFESI } from "@/server/modules/komite-keperawatan/komkep.constants";
import type { SaringDasbor as Saring } from "@/server/modules/komite-keperawatan/komkep.dasbor";
import { opsiDari, Pilih } from "../Pilih";

export const PATH_PRESENTASI = "/komite-keperawatan/presentasi";

/** Saringan ke alamat halaman: profesi & kelompok unit. Kosong = semua. */
export const querySaring = (s: Saring): string => {
  const q = new URLSearchParams();
  if (s.profesi) q.set("profesi", s.profesi);
  if (s.unit) q.set("unit", s.unit);
  return q.size > 0 ? `?${q}` : "";
};

/** Saringan dashboard (tersimpan di alamat, bisa dibagikan) dan tombol presentasi dengan saringan yang sama. */
export function SaringDasbor({ saring, opsiUnit }: { saring: Saring; opsiUnit: string[] }) {
  const id = useId();
  const router = useRouter();
  const path = usePathname();
  const [sibuk, mulai] = useTransition();
  const ubah = (s: Saring) => mulai(() => router.replace(`${path}${querySaring(s)}`, { scroll: false }));
  const aktif = Boolean(saring.profesi || saring.unit);

  return (
    <div className="flex flex-wrap items-end gap-x-2 gap-y-3" aria-busy={sibuk}>
      <div className="flex w-full min-w-0 flex-col gap-1 sm:w-40">
        <span id={`${id}-profesi`} className="text-xs font-medium text-muted-foreground">
          Profesi
        </span>
        <Pilih
          aria-labelledby={`${id}-profesi`}
          kosong="Semua profesi"
          value={saring.profesi}
          grup={[{ opsi: opsiDari(PROFESI) }]}
          onChange={(v) => ubah({ ...saring, profesi: v as Saring["profesi"] })}
          sorot
        />
      </div>
      <div className="flex w-full min-w-0 flex-col gap-1 sm:w-48">
        <span id={`${id}-unit`} className="text-xs font-medium text-muted-foreground">
          Unit
        </span>
        <Pilih
          aria-labelledby={`${id}-unit`}
          kosong="Semua unit"
          value={saring.unit}
          grup={[{ opsi: opsiUnit.map((u) => ({ value: u, label: u })) }]}
          onChange={(v) => ubah({ ...saring, unit: v })}
          sorot
        />
      </div>
      {aktif && (
        <Button size="sm" variant="ghost" className="pointer-coarse:h-11" onClick={() => ubah({ profesi: "", unit: "" })}>
          <X data-icon="inline-start" aria-hidden />
          Hapus saringan
        </Button>
      )}
      {sibuk && <Loader2 className="mb-1.5 size-4 animate-spin text-muted-foreground motion-reduce:animate-none" aria-label="Memuat" />}
      <Link
        href={`${PATH_PRESENTASI}${querySaring(saring)}`}
        data-slot="button"
        className={cn(buttonVariants({ size: "sm" }), "sm:ml-auto pointer-coarse:h-11")}
      >
        <Presentation data-icon="inline-start" aria-hidden />
        Presentasi
      </Link>
    </div>
  );
}
