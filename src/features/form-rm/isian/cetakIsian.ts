/**
 * Buka halaman cetak isian SETELAH perubahan di layar tersimpan. Halaman cetak
 * membaca data dari server, sedangkan simpan otomatis berjeda; tanpa menunggu,
 * tab cetak bisa membaca versi lama (kolom yang baru dipilih tampak kosong).
 *
 * Tab dibuka lebih dulu (masih di dalam klik → tak diblokir peramban), baru
 * diarahkan setelah `simpan` selesai. Gagal simpan → tab ditutup lagi.
 */
export type HasilCetak = "dibuka" | "gagal-simpan" | "tab-diblokir";

type TabCetak = Pick<Window, "close" | "closed"> & {
  opener: unknown;
  document: Pick<Document, "title"> & { body: { textContent: string | null } };
  location: { replace: (url: string) => void };
};

export async function bukaCetakSetelahSimpan(
  url: string,
  simpan: () => Promise<boolean>,
  bukaTab: () => TabCetak | null = () => window.open("about:blank", "_blank"),
): Promise<HasilCetak> {
  const tab = bukaTab();
  if (tab) {
    tab.opener = null;
    tab.document.title = "Menyiapkan cetakan…";
    tab.document.body.textContent = "Menyimpan perubahan terakhir sebelum mencetak…";
  }
  const ok = await simpan().catch(() => false);
  if (!ok) {
    tab?.close();
    return "gagal-simpan";
  }
  if (!tab) return "tab-diblokir";
  if (!tab.closed) tab.location.replace(url);
  return "dibuka";
}
