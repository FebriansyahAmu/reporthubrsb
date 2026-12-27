import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { buttonVariants } from "@/components/shadcn/button";
import { cn } from "@/lib/cn";
import { PATH_RAPAT } from "./tampilan";

/** Kembali ke daftar di tahun rapatnya. */
export function KembaliKeRapat({ tahun }: { tahun?: string }) {
  return (
    <Link
      href={tahun ? `${PATH_RAPAT}?tahun=${tahun}` : PATH_RAPAT}
      data-slot="button"
      className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-2 text-muted-foreground pointer-coarse:h-11")}
    >
      <ArrowLeft data-icon="inline-start" aria-hidden />
      Rapat{tahun && ` ${tahun}`}
    </Link>
  );
}
