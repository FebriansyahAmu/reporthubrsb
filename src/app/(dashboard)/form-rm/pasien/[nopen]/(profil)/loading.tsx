import { Card } from "@/components/shadcn/card";
import { Skeleton } from "@/components/shadcn/skeleton";

/**
 * Fallback saat halaman pasien memuat data SIMGOS. Kehadiran loading.tsx membatasi
 * biaya prefetch/navigasi Next.js (hanya shell statis ini). Rute ini tak pernah
 * `redirect()` / `notFound()`: keduanya jadi meta-tag berstatus 200 di bawah
 * boundary loading. Bentuknya = tata letak halaman agar tak melompat saat tampil.
 */
export default function Loading() {
  return (
    <div className="@container space-y-5" aria-busy="true">
      <p role="status" className="sr-only">
        Memuat data pasien…
      </p>
      <Skeleton className="h-8 w-56" />
      <Card className="p-4 shadow-xs @lg:p-5">
        <div className="flex flex-col gap-5 @4xl:flex-row @4xl:justify-between @4xl:gap-8">
          <div className="min-w-0 flex-1">
            <Skeleton className="h-7 w-72 max-w-full" />
            <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 @xl:grid-cols-3">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="space-y-1.5">
                  <Skeleton className="h-3 w-14" />
                  <Skeleton className="h-4 w-28 max-w-full" />
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-3 @4xl:w-88 @4xl:shrink-0 @4xl:pl-8">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-2 w-full rounded-full" />
            <Skeleton className="h-3 w-48" />
          </div>
        </div>
      </Card>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 @4xl:grid-cols-[minmax(0,1fr)_20rem] @7xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="space-y-4">
          <Skeleton className="h-8 w-80 max-w-full" />
          <KartuBaris jumlah={4} />
          <KartuBaris jumlah={2} />
        </div>
        <KartuBaris jumlah={2} />
      </div>
    </div>
  );
}

function KartuBaris({ jumlah }: { jumlah: number }) {
  return (
    <Card size="sm" className="gap-0 divide-y py-0 shadow-xs">
      <div className="px-4 py-3">
        <Skeleton className="h-4 w-36" />
      </div>
      {Array.from({ length: jumlah }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3.5">
          <Skeleton className="size-9 shrink-0" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-3 w-2/5" />
          </div>
          <Skeleton className="h-7 w-20 shrink-0" />
        </div>
      ))}
    </Card>
  );
}
