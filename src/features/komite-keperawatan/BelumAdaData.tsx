import type { ReactNode } from "react";
import { UsersRound } from "lucide-react";
import { Card } from "@/components/shadcn/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/shadcn/empty";
import { ImporDialog } from "./ImporDialog";

/** Keadaan awal modul, sebelum ada satu pun tenaga. `tambah` = tombol menambah satu per satu. */
export function BelumAdaData({ bolehImpor, tambah }: { bolehImpor: boolean; tambah?: ReactNode }) {
  return (
    <Card>
      <Empty className="py-14">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <UsersRound aria-hidden />
          </EmptyMedia>
          <EmptyTitle>Belum ada data perawat dan bidan</EmptyTitle>
          <EmptyDescription>
            {bolehImpor
              ? "Impor daftar dari Excel. Berkas diperiksa dulu, dan Anda melihat hasilnya sebelum disimpan."
              : "Minta pengelola data Komite Keperawatan mengimpor daftarnya."}
          </EmptyDescription>
        </EmptyHeader>
        {bolehImpor && (
          <EmptyContent className="flex-row flex-wrap justify-center">
            <ImporDialog utama />
            {tambah}
          </EmptyContent>
        )}
      </Empty>
    </Card>
  );
}
