import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span className="grid size-8 place-items-center rounded-xl bg-brand-gradient shadow-glow">
        <svg viewBox="0 0 64 64" className="size-5" aria-hidden="true">
          <path d="M18 17h28v7L28 40h18v7H18v-7l18-16H18z" className="fill-on-brand" />
        </svg>
      </span>
      <span className="font-display text-lg font-bold tracking-tight">Zed Store</span>
    </span>
  );
}
