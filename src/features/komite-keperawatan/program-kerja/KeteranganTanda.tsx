import { KEADAAN_JADWAL, type KeadaanJadwal } from "@/server/modules/komite-keperawatan/komkep.proker.constants";
import { TandaJadwal } from "./bagian";

const URUTAN: KeadaanJadwal[] = ["SELESAI", "NIHIL", "BULAN_INI", "TERLEWAT", "DIRENCANAKAN", "TIDAK"];

/** Arti tanda di tabel jadwal. */
export function KeteranganTanda() {
  return (
    <ul aria-label="Arti tanda" className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
      {URUTAN.map((k) => (
        <li key={k} title={KEADAAN_JADWAL[k].arti} className="flex items-center gap-1.5">
          <TandaJadwal keadaan={k} kelompok={null} className="size-5 rounded-md [&_svg]:size-3" />
          {KEADAAN_JADWAL[k].label}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-full bg-warning" aria-hidden />
        Laporan belum ada
      </li>
      <li className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-full bg-danger" aria-hidden />
        Laporan lewat batas
      </li>
    </ul>
  );
}
