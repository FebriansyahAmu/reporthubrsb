/**
 * Opsi QR bersama cetak (server, `server/lib/qr.ts`) dan pratinjau di layar
 * isian (browser) — sama persis agar kode QR yang terlihat saat mengisi identik
 * dengan yang tercetak. `margin` = quiet-zone dalam modul; koreksi galat "M"
 * toleran noda cetak tanpa terlalu memadatkan modul.
 */
export const OPSI_QR = { margin: 2, errorCorrectionLevel: "M" } as const;
