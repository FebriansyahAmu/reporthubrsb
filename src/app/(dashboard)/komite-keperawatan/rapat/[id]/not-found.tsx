import { CalendarX2 } from "lucide-react";
import { Card } from "@/components/shadcn/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/shadcn/empty";
import { KembaliKeRapat } from "@/features/komite-keperawatan/rapat/KembaliKeRapat";

export default function RapatTidakDitemukan() {
  return (
    <div className="tema-netral space-y-3">
      <KembaliKeRapat />
      <Card>
        <Empty className="py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CalendarX2 aria-hidden />
            </EmptyMedia>
            <h1>
              <EmptyTitle>Rapat tidak ditemukan</EmptyTitle>
            </h1>
            <EmptyDescription>Alamatnya salah. Cari lagi dari daftar rapat.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </Card>
    </div>
  );
}
