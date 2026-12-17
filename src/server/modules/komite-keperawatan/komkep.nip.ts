/**
 * Isi NIP/NIPPPK 18 angka (Peraturan BKN): 8 tanggal lahir, 4 tahun + 2 bulan
 * pengangkatan, 1 jenis kelamin (1 pria, 2 wanita), 3 nomor urut. Pada PPPK dua
 * angka "bulan" diganti kode "21". Dipakai untuk menandai NIP yang janggal dan
 * mengisi tanggal lahir/jenis kelamin. Fungsi murni.
 */
export type IsiNip = {
  pppk: boolean;
  tanggalLahir: string;
  jenisKelamin: "L" | "P";
};

export const normalNip = (teks: string): string => teks.replace(/[\s.'’-]/g, "");

/** Tanggal kalender sungguhan ("1995-02-30" bukan). */
export function tanggalAda(iso: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return false;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
}

/** null = kosong, bukan 18 angka, atau tanggal di dalamnya tidak mungkin. */
export function uraiNip(nip: string | null | undefined): IsiNip | null {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{4})(\d{2})([12])\d{3}$/.exec(nip ?? "");
  if (!m) return null;
  const tanggalLahir = `${m[1]}-${m[2]}-${m[3]}`;
  if (!tanggalAda(tanggalLahir)) return null;
  const pppk = m[5] === "21";
  const bulan = Number(m[5]);
  if (!pppk && (bulan < 1 || bulan > 12)) return null;
  // Diangkat sebelum umur 15 = salah ketik.
  if (Number(m[4]) - Number(m[1]) < 15) return null;
  return { pppk, tanggalLahir, jenisKelamin: m[6] === "1" ? "L" : "P" };
}
