"use client";

import { useState } from "react";
import Link from "next/link";
import { Pencil, Plus } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/shadcn/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shadcn/table";
import { cn } from "@/lib/cn";
import type { Penandatangan } from "@/server/modules/komite-keperawatan/komkep.pengaturan";
import type { UnitPengaturan } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { tautanDaftar } from "../daftar/saring";
import { KartuPenandatangan } from "./KartuPenandatangan";
import { UnitDialog } from "./UnitDialog";

/** Unit penempatan, penandatangan laporan, dan batas "Segera berakhir". `tautan`: jumlah orang menuju daftar tenaga. */
export function PengaturanView({
  unit,
  penandatangan,
  ambangBulan,
  bolehUbah,
  tautan,
}: {
  unit: UnitPengaturan[];
  penandatangan: Penandatangan;
  ambangBulan: number;
  bolehUbah: boolean;
  tautan: boolean;
}) {
  const [dialog, setDialog] = useState<{ unit?: UnitPengaturan } | null>(null);
  const kelompok = [...new Set(unit.map((u) => u.kelompok))];
  return (
    <div className="space-y-4">
      <Card className="gap-0 pb-0">
        <CardHeader className="pb-(--card-spacing)">
          <CardTitle>
            <h2>Unit penempatan</h2>
          </CardTitle>
          <CardDescription>Dipakai saat menempatkan orang, dan untuk kepatuhan SIP per kelompok di dashboard.</CardDescription>
          {bolehUbah && (
            <CardAction>
              <Button size="sm" className="pointer-coarse:h-11" onClick={() => setDialog({})}>
                <Plus data-icon="inline-start" aria-hidden />
                Tambah unit
              </Button>
            </CardAction>
          )}
        </CardHeader>
        <div className="@container border-t">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow className="text-xs hover:bg-transparent [&>th]:text-muted-foreground">
                <TableHead scope="col" className="pl-4">Unit</TableHead>
                <TableHead scope="col" className="@max-lg:hidden">Melayani pasien</TableHead>
                <TableHead scope="col" className="text-right">Orang</TableHead>
                {bolehUbah && (
                  <TableHead scope="col" className="w-px pr-4">
                    <span className="sr-only">Ubah</span>
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            {kelompok.map((k) => {
              const isi = unit.filter((u) => u.kelompok === k);
              return (
                <TableBody key={k} className="border-b last:border-b-0">
                  {/* Kelompok berisi satu unit bernama sama: judulnya hanya mengulang. */}
                  {(isi.length > 1 || isi[0].nama !== k) && (
                    <TableRow className="border-b-0 hover:bg-transparent">
                      <th scope="rowgroup" colSpan={bolehUbah ? 4 : 3} className="px-4 pt-3 pb-1 text-left text-[13px] font-medium text-muted-foreground">
                        {k}
                      </th>
                    </TableRow>
                  )}
                  {isi.map((u) => (
                    <TableRow key={u.id} data-unit={u.id} className="border-b-0">
                      <TableHead scope="row" className="h-auto py-1.5 pl-4 font-medium whitespace-normal">
                        <span className={cn("mr-2 wrap-break-word", !u.aktif && "text-muted-foreground")}>{u.nama}</span>
                        {!u.aktif && <Badge variant="outline">Tidak dipakai</Badge>}
                        {!u.pelayanan && <span className="block text-[13px] font-normal text-muted-foreground @lg:hidden">Tidak melayani pasien</span>}
                      </TableHead>
                      <TableCell className={cn("py-1.5 @max-lg:hidden", !u.pelayanan && "text-muted-foreground")}>
                        {u.pelayanan ? "Ya" : "Tidak"}
                      </TableCell>
                      <TableCell className="py-1.5 text-right tabular-nums">
                        {tautan && u.orang > 0 ? (
                          <Link
                            href={tautanDaftar({ unit: u.id })}
                            prefetch={false}
                            className="inline-flex items-center justify-end rounded-sm text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11 pointer-coarse:min-w-11"
                          >
                            {u.orang}
                            <span className="sr-only"> orang di {u.nama}</span>
                          </Link>
                        ) : (
                          u.orang
                        )}
                      </TableCell>
                      {bolehUbah && (
                        <TableCell className="py-1.5 pr-4">
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            title="Ubah"
                            aria-label={`Ubah ${u.nama}`}
                            className="text-muted-foreground pointer-coarse:size-11"
                            onClick={() => setDialog({ unit: u })}
                          >
                            <Pencil aria-hidden />
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              );
            })}
          </Table>
        </div>
      </Card>

      <KartuPenandatangan ttd={penandatangan} bolehUbah={bolehUbah} />

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Batas “Segera berakhir”</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p>
            SIP ditandai “Segera berakhir” sejak <span className="font-medium">{ambangBulan} bulan</span> sebelum habis.
          </p>
          <p className="text-muted-foreground">Batas ini berlaku untuk semua orang dan belum bisa diubah dari sini.</p>
        </CardContent>
      </Card>
      {dialog && <UnitDialog unit={dialog.unit} kelompok={kelompok} onTutup={() => setDialog(null)} />}
    </div>
  );
}
