import { hapusBerkasSip } from "@/server/modules/komite-keperawatan/komkep.berkas.service";
import { MODUL_KOMKEP_TENAGA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { ruteUbah } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { skemaAlasan } from "@/server/modules/komite-keperawatan/komkep.schema";

/** Berkas tidak punya versi: penggantinya ber-ID lain, jadi yang lama tidak akan salah terhapus. */
const skemaHapusBerkas = skemaAlasan.pick({ alasan: true });

/** POST { alasan } — hapus scan SIP; SIP-nya tetap ada. */
export const POST = ruteUbah<{ id: string }>(MODUL_KOMKEP_TENAGA, "delete", (isi, aktor, { id }) =>
  hapusBerkasSip(id, skemaHapusBerkas.parse(isi).alasan, aktor),
);
