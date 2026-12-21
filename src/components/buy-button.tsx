import { ExternalLink } from "lucide-react";

import { platformClass } from "@/components/platform-badge";
import { buyLabel, safeHref, type Product } from "@/lib/catalog";
import { recordBuyClick } from "@/lib/analytics";
import { cn } from "@/lib/utils";

export function BuyButton({
  product,
  size = "default",
  className,
}: {
  product: Pick<Product, "platform" | "affiliate_url" | "name"> & { id?: string };
  size?: "default" | "lg";
  className?: string;
}) {
  const href = safeHref(product.affiliate_url);
  if (!href) {
    return (
      <span
        aria-disabled="true"
        className={cn(
          "inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-full font-semibold opacity-60",
          size === "lg" ? "h-12 px-7 text-base" : "h-10 px-4 text-sm",
          platformClass(product.platform),
          className,
        )}
      >
        {buyLabel(product.platform)}
      </span>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="sponsored nofollow noopener noreferrer"
      aria-label={`${buyLabel(product.platform)}: ${product.name} (opens in a new tab)`}
      onClick={() => void recordBuyClick(product.id)}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition duration-200 hover:brightness-110 active:scale-[0.98] focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
        size === "lg" ? "h-12 px-7 text-base" : "h-10 px-4 text-sm",
        platformClass(product.platform),
        className,
      )}
    >
      {buyLabel(product.platform)}
      <ExternalLink className="size-4" aria-hidden="true" />
    </a>
  );
}
