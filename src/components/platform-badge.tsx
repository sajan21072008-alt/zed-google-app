import { platformLabel } from "@/lib/catalog";
import { cn } from "@/lib/utils";

const PLATFORM_CLASS: Record<string, string> = {
  amazon: "bg-amazon text-amazon-foreground",
  flipkart: "bg-flipkart text-flipkart-foreground",
  meesho: "bg-meesho text-meesho-foreground",
};

export function platformClass(platform: string): string {
  return PLATFORM_CLASS[platform] ?? "bg-secondary text-secondary-foreground";
}

export function PlatformBadge({ platform, className }: { platform: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide shadow-sm",
        platformClass(platform),
        className,
      )}
    >
      {platformLabel(platform)}
    </span>
  );
}
