import * as React from "react"
import { cn } from "cn"

/**
 * Bilah kemajuan di atas `<progress>` asli. Aturan -webkit- dan -moz- sengaja
 * terpisah: digabung dalam satu aturan, keduanya diabaikan browser.
 */
function Progress({ className, ...props }: React.ComponentProps<"progress">) {
  return (
    <progress
      data-slot="progress"
      className={cn(
        "block h-1.5 w-full appearance-none overflow-clip rounded-full border-0 bg-border text-primary",
        "[&::-webkit-progress-bar]:bg-transparent",
        "[&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-current [&::-webkit-progress-value]:transition-[inline-size] [&::-webkit-progress-value]:duration-200",
        "[&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-current",
        className
      )}
      {...props}
    />
  )
}

export { Progress }
