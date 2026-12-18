import type { SinkronSimrs } from "@/server/modules/form-rm/isian.types";

export type NadaSinkron = "ok" | "peringatan" | "info";

/**
 * Teks hasil tulis-balik RM.04 → triase SIMRS (satu sumber untuk baris status
 * di layar isian dan pemberitahuan setelah FINALKAN). `draf` membedakan saran
 * tindak lanjut: draf dicoba lagi saat simpan berikutnya, final tidak.
 */
export function teksSinkronSimrs(sinkron: SinkronSimrs, draf: boolean): { nada: NadaSinkron; teks: string } {
  switch (sinkron.status) {
    case "terkirim":
      return { nada: "ok", teks: "Triase SIMRS diperbarui mengikuti isian ini." };
    case "sama":
      return { nada: "ok", teks: "Triase SIMRS sudah sesuai dengan isian ini." };
    case "dibuat":
      return { nada: "ok", teks: "Triase SIMRS dibuat dari isian ini (status final di SIMRS)." };
    case "tidak-ada":
      return { nada: "info", teks: "Pendaftaran ini belum punya triase di SIMRS — triase SIMRS dibuat otomatis saat isian difinalkan." };
    case "tanpa-pengguna":
      return {
        nada: "peringatan",
        teks: "Triase SIMRS tidak dibuat: akun Anda tidak terhubung ke pengguna SIMRS. Minta admin menghubungkan akun, lalu buka koreksi dan finalkan ulang.",
      };
    case "tanpa-kunjungan":
      return { nada: "peringatan", teks: "Triase SIMRS tidak dibuat: kunjungan IGD pendaftaran ini tidak ditemukan atau sudah batal di SIMRS." };
    case "gagal":
      return draf
        ? { nada: "peringatan", teks: "Triase SIMRS belum diperbarui — dicoba lagi pada simpan berikutnya." }
        : { nada: "peringatan", teks: "Triase SIMRS gagal dikirim saat finalisasi. Buka koreksi lalu finalkan ulang, atau hubungi IT." };
    case "nonaktif":
      return { nada: "info", teks: "Pengiriman ke triase SIMRS sedang dinonaktifkan." };
  }
}
