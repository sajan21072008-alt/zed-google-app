import { Link } from "@tanstack/react-router";

import { BuyButton } from "@/components/buy-button";
import { PlatformBadge } from "@/components/platform-badge";
import {
  categoryLabel,
  formatPrice,
  safeImageUrl,
  type CategoryItem,
  type Product,
} from "@/lib/catalog";

export function ProductCard({
  product,
  priority = false,
  categories,
}: {
  product: Product;
  priority?: boolean;
  categories?: readonly CategoryItem[] | undefined;
}) {
  const image = safeImageUrl(product.images[0]);
  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl border bg-card shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-glow active:scale-[0.99]">
      <Link
        to="/product/$productId"
        params={{ productId: product.id }}
        className="relative block aspect-square overflow-hidden bg-muted"
        aria-label={product.name}
      >
        {image ? (
          <img
            src={image}
            alt={product.name}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            decoding="async"
            className="size-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : null}
        <PlatformBadge platform={product.platform} className="absolute left-3 top-3" />
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="truncate text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {categoryLabel(product.category, categories)}
          {product.niche ? ` · ${product.niche}` : ""}
        </p>
        <h3 className="line-clamp-2 min-h-10 text-sm font-semibold leading-5">
          <Link
            to="/product/$productId"
            params={{ productId: product.id }}
            className="transition-colors hover:text-primary"
          >
            {product.name}
          </Link>
        </h3>
        <div className="mt-auto">
          <span className="font-display text-lg font-bold">{formatPrice(product.price)}</span>
        </div>
        <BuyButton product={product} className="mt-1 w-full" />
      </div>
    </article>
  );
}

export function ProductGrid({
  products,
  priorityCount = 0,
  categories,
}: {
  products: Product[];
  priorityCount?: number;
  categories?: readonly CategoryItem[] | undefined;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
      {products.map((p, i) => (
        <ProductCard key={p.id} product={p} priority={i < priorityCount} categories={categories} />
      ))}
    </div>
  );
}
