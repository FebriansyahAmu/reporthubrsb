"use client";

import { CalendarCog, CalendarX2, ChevronDown, Clock, EllipsisVertical, LockKeyholeOpen, MapPin, Printer, UserRound, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Card } from "@/components/shadcn/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/shadcn/dropdown-menu";
import { jarakTarget, rentangJam } from "@/server/modules/komite-keperawatan/komkep.rapat.aturan";
import { JENIS_RAPAT } from "@/server/modules/komite-keperawatan/komkep.rapat.constants";
import type { RapatTampil } from "@/server/modules/komite-keperawatan/komkep.rapat.service";
import { LencanaRapat, LencanaTerbatas, TandaPenyelenggara, UbinTanggal } from "./bagian";
import { API_RAPAT, tanggalBerhari } from "./tampilan";

const BUTIR = "gap-2 pointer-coarse:py-2.5";

const Fakta = ({ ikon: Ikon, label, children }: { ikon: LucideIcon; label: string; children: ReactNode }) => (
  <div className="flex min-w-0 items-start gap-1.5">
    <dt>
      <Ikon className="mt-0.5 size-4 text-muted-foreground" aria-hidden />
      <span className="sr-only">{label}</span>
    </dt>
    <dd className="min-w-0 wrap-anywhere">{children}</dd>
  </div>
);

/** Judul, waktu, dan tempat rapat, beserta tindakan atas rapatnya sendiri. */
export function KepalaRapat({
  rapat: r,
  bolehUbah,
  bolehCetak,
  onUbah,
  onBatal,
  onBuka,
}: {
  rapat: RapatTampil;
  bolehUbah: boolean;
  bolehCetak: boolean;
  onUbah: () => void;
  onBatal: () => void;
  onBuka: () => void;
}) {
  const batal = r.dibatalkan !== null;
  const jarak = r.keadaan === "TERJADWAL" ? jarakTarget(r.tanggal, r.hariIni) : "";
  const cetak = (jenis: "notula" | "hadir") => <a href={`${API_RAPAT}/${r.id}/cetak?jenis=${jenis}`} target="_blank" rel="noreferrer" />;
  return (
    <Card data-uji="kepala-rapat" className="@container flex-row flex-wrap items-start gap-x-4 gap-y-3 px-4">
      <UbinTanggal tanggal={r.tanggal} penyelenggara={r.penyelenggara} redup={batal} besar />
      <div className="min-w-0 flex-1 basis-48">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h1 className="text-xl leading-tight font-semibold tracking-tight wrap-anywhere">{r.judul}</h1>
          <LencanaRapat keadaan={r.keadaan} />
          {jarak && <Badge variant={r.tanggal === r.hariIni ? "default" : "outline"}>{jarak}</Badge>}
          {r.terbatas && <LencanaTerbatas />}
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
          <TandaPenyelenggara penyelenggara={r.penyelenggara} />
          <span>Rapat {JENIS_RAPAT[r.jenis].label.toLowerCase()}</span>
        </p>
        <dl className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1.5">
          <Fakta ikon={Clock} label="Waktu">
            {tanggalBerhari(r.tanggal)}, {rentangJam(r)} WITA
          </Fakta>
          {r.tempat && (
            <Fakta ikon={MapPin} label="Tempat">
              {r.tempat}
            </Fakta>
          )}
          {r.pimpinan && (
            <Fakta ikon={UserRound} label="Pimpinan rapat">
              {r.pimpinan}
            </Fakta>
          )}
        </dl>
      </div>
      <div className="flex items-center gap-1.5 @max-md:w-full">
        {bolehCetak && !batal && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button size="sm" variant="outline" className="pointer-coarse:h-11">
                  <Printer data-icon="inline-start" aria-hidden />
                  Cetak
                  <ChevronDown data-icon="inline-end" aria-hidden />
                </Button>
              }
            />
            <DropdownMenuContent align="end" className="tema-netral w-60">
              <DropdownMenuItem className={BUTIR} render={cetak("hadir")}>
                <span>
                  Daftar hadir
                  <span className="block text-xs text-muted-foreground">Kolom tanda tangan tiap peserta</span>
                </span>
              </DropdownMenuItem>
              <DropdownMenuItem className={BUTIR} render={cetak("notula")}>
                <span>
                  Notula
                  <span className="block text-xs text-muted-foreground">{r.ditetapkan ? "Siap ditandatangani" : "Masih draf, belum ditetapkan"}</span>
                </span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {bolehUbah && !batal && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button size="icon-sm" variant="ghost" aria-label="Tindakan lain untuk rapat ini" className="text-muted-foreground pointer-coarse:size-11">
                  <EllipsisVertical aria-hidden />
                </Button>
              }
            />
            <DropdownMenuContent align="end" className="tema-netral w-52">
              {r.ditetapkan ? (
                <DropdownMenuItem className={BUTIR} onClick={onBuka}>
                  <LockKeyholeOpen aria-hidden />
                  Buka notula
                </DropdownMenuItem>
              ) : (
                <>
                  <DropdownMenuItem className={BUTIR} onClick={onUbah}>
                    <CalendarCog aria-hidden />
                    Ubah jadwal
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" className={BUTIR} onClick={onBatal}>
                    <CalendarX2 aria-hidden />
                    Batalkan rapat
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </Card>
  );
}
