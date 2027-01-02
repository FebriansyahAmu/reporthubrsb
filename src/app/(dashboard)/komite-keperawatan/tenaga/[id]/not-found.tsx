import { UserX } from "lucide-react";
import { Card } from "@/components/shadcn/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/shadcn/empty";
import { KembaliKeDaftar } from "@/features/komite-keperawatan/detail/KembaliKeDaftar";

export default function TenagaTidakDitemukan() {
  return (
    <div className="tema-netral space-y-3">
      <KembaliKeDaftar />
      <Card>
        <Empty className="py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <UserX aria-hidden />
            </EmptyMedia>
            <h1>
              <EmptyTitle>Data tenaga tidak ditemukan</EmptyTitle>
            </h1>
            <EmptyDescription>Alamatnya salah, atau datanya sudah dihapus. Cari lagi dari daftar tenaga.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </Card>
    </div>
  );
}
