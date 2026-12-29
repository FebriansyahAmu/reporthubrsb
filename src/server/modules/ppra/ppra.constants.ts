/**
 * Laporan PPRA (Program Pengendalian Resistensi Antimikroba): resep antibiotik per pasien.
 * Aturan & sumber data: docs/laporan-ppra.md. Murni, aman untuk klien.
 */

export const JUDUL_PPRA = "Laporan Penggunaan Antibiotik (PPRA)";

/** Izin tersendiri: barisnya memuat nama pasien beserta diagnosanya. */
export const MODUL_PPRA = "laporan.ppra";

/** Aksi di `audit_log` DB aplikasi. */
export const AKSI_EKSPOR_PPRA = "laporan.ppra.ekspor";
export const AKSI_PEMETAAN_PPRA = "laporan.ppra.pemetaan";

/** Di atas ini ekspor ditolak, bukan dipotong diam-diam. */
export const MAKS_EKSPOR_PPRA = 10_000;

/** Paling banyak perubahan daftar obat sekali simpan. */
export const MAKS_PERUBAHAN_OBAT = 200;

/** `master.ruangan.JENIS_KUNJUNGAN` ruang tempat resep ditulis. */
export const JK_IGD = 2;
export const JK_RAWAT_INAP = 3;

export const LAYANAN_PPRA = {
  rj: { label: "Rawat jalan", jk: 1 },
  igd: { label: "IGD", jk: JK_IGD },
  ri: { label: "Rawat inap", jk: JK_RAWAT_INAP },
} as const;
export type LayananPpra = keyof typeof LAYANAN_PPRA;
export const KUNCI_LAYANAN = Object.keys(LAYANAN_PPRA) as LayananPpra[];

/**
 * Zat antibiotik yang dikenali dari nama barang atau nama generiknya. Setiap pengadaan membuat
 * barang baru di SIMGOS dengan ejaan yang berubah-ubah (Cefixim, CEFIXIM, Sefiksim), jadi
 * pengenalannya lewat nama, bukan daftar ID.
 *
 * `daftar`: ada di daftar 22 obat PPRA; RegExp = hanya bentuk/kekuatan yang namanya cocok.
 */
export type Zat = { id: string; nama: string; pola: RegExp; daftar?: true | RegExp };

export const ZAT: readonly Zat[] = [
  { id: "amoksisilin-klavulanat", nama: "Amoksisilin + klavulanat", pola: /[ck]lavulan|co-?amoxiclav/ },
  { id: "amoksisilin", nama: "Amoksisilin", pola: /amo(x|ks|kx)[iy]c?[cs]+il+in/, daftar: /drops|\b100 ?mg|\b125/ },
  { id: "ampisilin-sulbaktam", nama: "Ampisilin + sulbaktam", pola: /sulbac?[kt]am/ },
  { id: "ampisilin", nama: "Ampisilin", pola: /ampi[cs]il+in/, daftar: /\binj/ },
  { id: "azitromisin", nama: "Azitromisin", pola: /a[zs]ith?rom[iy][cs]in/, daftar: true },
  { id: "eritromisin", nama: "Eritromisin", pola: /er[iy]th?rom[iy][cs]in/, daftar: true },
  { id: "klaritromisin", nama: "Klaritromisin", pola: /[ck]larith?rom[iy][cs]in/ },
  { id: "spiramisin", nama: "Spiramisin", pola: /spiram[iy][cs]in/ },
  { id: "sefadroksil", nama: "Sefadroksil", pola: /[cs]efa(dr|d)o(x|ks)[iy]l|widroxil/, daftar: true },
  { id: "sefaleksin", nama: "Sefaleksin", pola: /[cs](ef|eph)ale(x|ks)in/ },
  { id: "sefazolin", nama: "Sefazolin", pola: /[cs]efazolin/ },
  { id: "sefiksim", nama: "Sefiksim", pola: /[cs]efi(x|ks)im/, daftar: true },
  { id: "sefotaksim", nama: "Sefotaksim", pola: /[cs]efota(x|ks)im/, daftar: true },
  { id: "seftriakson", nama: "Seftriakson", pola: /[cs]eftria(x|ks)on/, daftar: true },
  { id: "seftazidim", nama: "Seftazidim", pola: /[cs]eftazidim/ },
  { id: "sefuroksim", nama: "Sefuroksim", pola: /[cs]efuro(x|ks)im/ },
  { id: "sefepim", nama: "Sefepim", pola: /[cs]efepim/ },
  { id: "sefoperazon", nama: "Sefoperazon", pola: /[cs]efoperazon/ },
  { id: "sefpodoksim", nama: "Sefpodoksim", pola: /[cs]efpodo(x|ks)im/ },
  { id: "meropenem", nama: "Meropenem", pola: /meropenem/ },
  { id: "imipenem", nama: "Imipenem", pola: /imipenem/ },
  { id: "ertapenem", nama: "Ertapenem", pola: /ertapenem/ },
  { id: "siprofloksasin", nama: "Siprofloksasin", pola: /[cs]iproflo(x|ks)a[cs]in/, daftar: true },
  { id: "levofloksasin", nama: "Levofloksasin", pola: /levoflo(x|ks)a[cs]in/ },
  { id: "moksifloksasin", nama: "Moksifloksasin", pola: /mo(x|ks)iflo(x|ks)a[cs]in/ },
  { id: "ofloksasin", nama: "Ofloksasin", pola: /\boflo(x|ks)a[cs]in/ },
  { id: "klindamisin", nama: "Klindamisin", pola: /[ck]lindam[iy][cs][iy]n/, daftar: true },
  { id: "linkomisin", nama: "Linkomisin", pola: /lin[ck]om[iy][cs]in/ },
  { id: "kotrimoksazol", nama: "Kotrimoksazol", pola: /[ck]o-?trimo(x|ks)a[zs]ol|sulfameto(x|ks)a[zs]ol|trimetoprim/, daftar: /\b480|dewasa/ },
  { id: "doksisiklin", nama: "Doksisiklin", pola: /do(x|ks)[iy][cs][iy][ck]lin/, daftar: true },
  { id: "tetrasiklin", nama: "Tetrasiklin", pola: /tetra[cs][iy][ck]lin/ },
  { id: "metronidazol", nama: "Metronidazol", pola: /metronida[zs]ol/, daftar: true },
  { id: "gentamisin", nama: "Gentamisin", pola: /gentam[iy][cs]in/, daftar: /^(?!.*(tetes|tts))/ },
  { id: "amikasin", nama: "Amikasin", pola: /amika[cs]in/ },
  { id: "tobramisin", nama: "Tobramisin", pola: /tobram[iy][cs]in/ },
  { id: "neomisin", nama: "Neomisin", pola: /neom[iy][cs]in/ },
  { id: "streptomisin", nama: "Streptomisin", pola: /streptom[iy][cs]in/ },
  { id: "kloramfenikol", nama: "Kloramfenikol", pola: /(ch|k|c)loramphen|(ch|k|c)loramfen/ },
  { id: "tiamfenikol", nama: "Tiamfenikol", pola: /th?iam(ph|f)eni[ck]ol/ },
  { id: "vankomisin", nama: "Vankomisin", pola: /van[ck]om[iy][cs]in/ },
  { id: "linezolid", nama: "Linezolid", pola: /linezolid/ },
  { id: "tigesiklin", nama: "Tigesiklin", pola: /tige[cs][iy][ck]lin/ },
  { id: "kolistin", nama: "Kolistin", pola: /[ck]olistin/ },
  { id: "polimiksin", nama: "Polimiksin B", pola: /pol[iy]m[iy](x|ks)in/ },
  { id: "fosfomisin", nama: "Fosfomisin", pola: /fosfom[iy][cs]in/ },
  { id: "nitrofurantoin", nama: "Nitrofurantoin", pola: /nitrofurantoin/ },
  { id: "mupirosin", nama: "Mupirosin", pola: /mupiro[cs]in/ },
  { id: "fusidat", nama: "Asam fusidat", pola: /fusid(at|ic|in)/ },
  { id: "basitrasin", nama: "Basitrasin", pola: /ba[cs]itra[cs]in/ },
  { id: "penisilin", nama: "Penisilin", pola: /pen[ie][cs]il+in/ },
  { id: "tazobaktam", nama: "Piperasilin + tazobaktam", pola: /tazoba[ck]tam|pipera[cs]il+in/ },
];
export const ZAT_BY_ID: ReadonlyMap<string, Zat> = new Map(ZAT.map((z) => [z.id, z]));

/** Antibiotik yang ditambahkan petugas tetapi zatnya tidak dikenali. */
export const ZAT_LAIN = "lain";

/**
 * Nama yang mirip antibiotik tetapi zatnya tidak ada di `ZAT`: tidak dihitung, tetapi petugas
 * diminta memeriksanya. Obat jamur dan kanker yang berakhiran serupa dikecualikan.
 */
export const POLA_MIRIP = /\b[cs]ef[a-z]{3}|penem\b|[cs]il+in|flo(x|ks)a[cs]in|m[iy][cs]in\b|[cs][iy][ck]line?\b|sulfa(di|me|na|ce)|antibioti[ck]/;
export const BUKAN_ANTIBIOTIK = /natam[iy][cs]in|bleom[iy][cs]in|mitom[iy][cs]in|da[ck]tinom[iy][cs]in/;
