"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RotateCcw } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { useToast } from "@/components/ui/Toast";
import { apiPost, pesanGalat } from "@/lib/api-client";

/** Kembalikan data yang dihapus. `apa` = yang dipulihkan, untuk pembaca layar dan pemberitahuan. */
export function PulihkanTombol({ url, apa }: { url: string; apa: string }) {
  const toast = useToast();
  const router = useRouter();
  const [sibuk, setSibuk] = useState(false);

  async function pulihkan() {
    setSibuk(true);
    try {
      await apiPost(url, {});
      toast.success("Data dipulihkan", apa);
      router.refresh();
    } catch (e) {
      toast.error("Gagal dipulihkan", pesanGalat(e));
      setSibuk(false);
    }
  }

  return (
    <Button size="sm" variant="outline" className="pointer-coarse:h-11" disabled={sibuk} focusableWhenDisabled onClick={pulihkan}>
      {sibuk ? (
        <Loader2 data-icon="inline-start" className="animate-spin motion-reduce:animate-none" aria-hidden />
      ) : (
        <RotateCcw data-icon="inline-start" aria-hidden />
      )}
      Pulihkan
      <span className="sr-only"> {apa}</span>
    </Button>
  );
}
