import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { BULAN_SINGKAT, NAMA_BULAN, SEMUA_BULAN, terlaksana } from "@/server/modules/komite-keperawatan/komkep.proker.aturan";
import { DAFTAR_KELOMPOK, KELOMPOK_PROKER } from "@/server/modules/komite-keperawatan/komkep.proker.constants";
import type { KegiatanTampil, ProkerTampil } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { bulanBerjalan } from "./jadwal";
import { warnaKelompok } from "./tampilan";

export const hitungKegiatan = (k: Pick<KegiatanTampil, "jadwal">) => ({
  selesai: k.jadwal.filter((j) => terlaksana(j.keadaan)).length,
  jumlah: k.jadwal.length,
});

/**
 * Tabel setahun: kegiatan ke bawah menurut subkomite, bulan ke samping. Dipakai untuk
 * membaca jadwal dan untuk mengaturnya; yang berbeda hanya isi selnya.
 */
export function KerangkaJadwal({
  data,
  keterangan,
  sel,
  akhir,
  jumlah,
}: {
  data: ProkerTampil;
  /** Dibaca pembaca layar sebelum tabelnya. */
  keterangan: string;
  sel: (k: KegiatanTampil, bulan: number) => ReactNode;
  /** Kolom terakhir tiap kegiatan. */
  akhir: (k: KegiatanTampil) => ReactNode;
  /** Baris jumlah per bulan. */
  jumlah: { label: string; isi: (bulan: number) => ReactNode; total: ReactNode };
}) {
  const kini = bulanBerjalan(data);
  // Kolom bulan berjalan diberi latar dari kepala sampai baris jumlah.
  const latar = (b: number) => b === kini && "bg-primary/7";
  return (
    <div className="overflow-x-auto overscroll-x-contain">
      <table className="w-full table-fixed border-separate border-spacing-0 text-sm">
        <caption className="sr-only">{keterangan}</caption>
        <colgroup>
          <col className="w-44 @3xl:w-56 @5xl:w-72" />
          {SEMUA_BULAN.map((b) => (
            <col key={b} className="w-8.5 @3xl:w-10" />
          ))}
          <col className="w-21" />
        </colgroup>
        <thead>
          <tr className="text-xs text-muted-foreground">
            <th scope="col" className="sticky left-0 z-10 border-b bg-card px-4 py-2 text-left font-medium">
              Kegiatan
            </th>
            {SEMUA_BULAN.map((b) => (
              <th key={b} scope="col" aria-current={b === kini ? "date" : undefined} className={cn("border-b px-0 py-2 text-center font-medium", latar(b))}>
                <abbr
                  title={NAMA_BULAN[b - 1]}
                  className={cn("no-underline", b === kini && "rounded-full bg-primary px-1.5 py-0.5 font-semibold text-primary-foreground")}
                >
                  {BULAN_SINGKAT[b - 1]}
                </abbr>
              </th>
            ))}
            <th scope="col" className="border-b px-2 py-2 text-left font-medium">
              <span className="sr-only">Terlaksana dan tindakan</span>
            </th>
          </tr>
        </thead>
        {DAFTAR_KELOMPOK.map((g) => {
          const kegiatan = data.kegiatan.filter((k) => k.kelompok === g);
          if (kegiatan.length === 0) return null;
          return (
            <tbody key={g} data-kelompok={g} style={warnaKelompok(g)}>
              <tr>
                <th
                  scope="rowgroup"
                  className="sticky left-0 z-10 border-b border-l-3 border-l-(--warna) bg-[color-mix(in_oklab,var(--warna)_9%,var(--card))] py-1.5 pr-2 pl-3 text-left text-[13px] font-semibold whitespace-nowrap"
                >
                  {KELOMPOK_PROKER[g].label}
                </th>
                <td colSpan={13} className="border-b bg-[color-mix(in_oklab,var(--warna)_9%,var(--card))]" />
              </tr>
              {kegiatan.map((k) => (
                <tr key={k.id} data-kegiatan={k.id} className="group/baris">
                  <th
                    scope="row"
                    className="sticky left-0 z-10 border-b bg-card px-4 py-2 text-left align-middle text-[13px] leading-snug font-normal group-hover/baris:bg-muted"
                  >
                    <span className="line-clamp-4 wrap-break-word">{k.nama}</span>
                    {k.bersyarat && <span className="mt-0.5 block text-xs text-muted-foreground">Hanya bila terjadi kasus</span>}
                  </th>
                  {SEMUA_BULAN.map((b) => (
                    <td key={b} className={cn("border-b p-0 text-center group-hover/baris:bg-muted", latar(b))}>
                      {sel(k, b)}
                    </td>
                  ))}
                  <td className="border-b px-2 py-1 group-hover/baris:bg-muted">{akhir(k)}</td>
                </tr>
              ))}
            </tbody>
          );
        })}
        <tfoot>
          <tr className="text-xs tabular-nums">
            <th scope="row" className="sticky left-0 z-10 bg-card px-4 py-2.5 text-left font-medium">
              {jumlah.label}
            </th>
            {SEMUA_BULAN.map((b) => (
              <td key={b} className={cn("px-0 py-2.5 text-center", latar(b))}>
                {jumlah.isi(b)}
              </td>
            ))}
            <td className="px-2 py-2.5 font-medium">{jumlah.total}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
