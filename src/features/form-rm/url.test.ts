import { describe, expect, it } from "vitest";
import { pintuDariPath, urlIsian } from "./url";

const i = (kode: string, nopen = "2612150025") => ({ kode, id: "abc", nopen });

describe("alamat isian mengikuti pintu masuk", () => {
  it("pintu pasien: di bawah episode, tanpa parameter", () => {
    expect(urlIsian("pasien", i("RM.03"))).toBe("/form-rm/pasien/2612150025/isian/abc");
    expect(urlIsian("pasien", i("RM.22"))).toBe("/form-rm/pasien/2612150025/isian/abc");
    expect(urlIsian("pasien", i("RM.04", ""))).toBe("/form-rm/pasien/belum-terdaftar/isian/abc");
  });
  it("pintu formulir & riwayat: `dari` hanya untuk form berlanjut yang tertaut", () => {
    expect(urlIsian("formulir", i("RM.03"))).toBe("/form-rm/f/RM.03/isian/abc?dari=2612150025");
    expect(urlIsian("formulir", i("RM.22"))).toBe("/form-rm/f/RM.22/isian/abc");
    expect(urlIsian("formulir", i("RM.04", ""))).toBe("/form-rm/f/RM.04/isian/abc");
    expect(urlIsian("riwayat", i("RM.22"))).toBe("/form-rm/riwayat/isian/abc");
  });
  it("pintu terbaca kembali dari alamatnya", () => {
    for (const p of ["pasien", "formulir", "riwayat"] as const) expect(pintuDariPath(urlIsian(p, i("RM.03")).split("?")[0])).toBe(p);
    expect(pintuDariPath("/form-rm/f/RM.03")).toBe("formulir");
    expect(pintuDariPath("/form-rm/pasien")).toBe("pasien");
  });
});
