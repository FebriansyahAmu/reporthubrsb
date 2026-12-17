import { PenjagaSesi } from "@/components/layout/PenjagaSesi";
import { aturanSesiKlien } from "@/server/auth/session";

/** Halaman layar penuh tanpa kerangka dashboard (mis. presentasi rapat). Sesi tetap dijaga. */
export default async function LayarLayout({ children }: { children: React.ReactNode }) {
  const sesi = await aturanSesiKlien();
  return (
    <div className="min-h-dvh bg-background">
      <PenjagaSesi {...sesi} />
      {children}
    </div>
  );
}
