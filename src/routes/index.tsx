import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import { useEffect, useState } from "react";

import { DealMarquee } from "@/components/deal-marquee";
import { ListingRequestForm } from "@/components/listing-request-form";
import { ProductGrid } from "@/components/product-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  categoryLabel,
  isCategory,
  isPlatform,
  PLATFORMS,
  type CategoryItem,
  type Product,
} from "@/lib/catalog";
import {
  categoriesQuery,
  demoSeedQuery,
  filterShowcaseProducts,
  productListQuery,
  recentProductsQuery,
  showcaseSettingsQuery,
} from "@/lib/products.queries";
import { cn } from "@/lib/utils";

export interface ShopSearch {
  q?: string;
  category?: string;
  platform?: string;
}

type ShopPatch = { [K in keyof ShopSearch]?: ShopSearch[K] | undefined };

export function cleanSearch(input: ShopPatch): ShopSearch {
  const out: ShopSearch = {};
  const q = input.q?.trim().slice(0, 100);
  if (q) out.q = q;
  if (isCategory(input.category)) out.category = input.category;
  if (isPlatform(input.platform)) out.platform = input.platform;
  return out;
}

export const Route = createFileRoute("/")({
  validateSearch: (s: Record<string, unknown>): ShopSearch => {
    const q = s["q"];
    const category = s["category"];
    const platform = s["platform"];
    return cleanSearch({
      q: typeof q === "string" ? q : undefined,
      category: typeof category === "string" ? category : undefined,
      platform: typeof platform === "string" ? platform : undefined,
    });
  },
  loaderDeps: ({ search }) => ({
    q: search.q,
    category: search.category,
    platform: search.platform,
  }),
  loader: ({ context, deps }) =>
    Promise.all([
      context.queryClient.ensureQueryData(productListQuery(cleanSearch(deps))),
      context.queryClient.ensureQueryData(recentProductsQuery),
      context.queryClient.ensureQueryData(categoriesQuery),
      context.queryClient.ensureQueryData(showcaseSettingsQuery),
      context.queryClient.ensureQueryData(demoSeedQuery),
    ]),
  head: () => ({
    meta: [
      { title: "Zed Store — Deals from Amazon, Flipkart & Meesho" },
      {
        name: "description",
        content:
          "Search and filter every Zed Store product by category, niche and platform: Amazon, Flipkart or Meesho.",
      },
      { property: "og:title", content: "Zed Store — Deals from Amazon, Flipkart & Meesho" },
      {
        property: "og:description",
        content: "Electronics, accessories, mobile, fashion and more from Amazon, Flipkart and Meesho.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ShopPage,
  errorComponent: ShopError,
  notFoundComponent: () => (
    <p className="p-10 text-center text-muted-foreground">Page not found.</p>
  ),
});

function ShopError({ error }: ErrorComponentProps) {
  console.error(error);
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-2xl font-bold">We couldn't load the products</h1>
      <p className="mt-2 text-muted-foreground">Please refresh the page to try again.</p>
    </div>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition duration-200 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
        active
          ? "border-transparent bg-brand-gradient text-on-brand shadow-glow"
          : "bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function groupProductsByCategory(
  products: Product[],
  categories: readonly CategoryItem[],
): Array<{ value: string; label: string; items: Product[] }> {
  const buckets = new Map<string, Product[]>();
  for (const product of products) {
    const existing = buckets.get(product.category);
    if (existing) {
      existing.push(product);
    } else {
      buckets.set(product.category, [product]);
    }
  }

  const ordered: Array<{ value: string; label: string; items: Product[] }> = [];
  for (const cat of categories) {
    const items = buckets.get(cat.value);
    if (items && items.length > 0) {
      ordered.push({ value: cat.value, label: cat.label, items });
      buckets.delete(cat.value);
    }
  }

  for (const [value, items] of buckets.entries()) {
    ordered.push({ value, label: categoryLabel(value, categories), items });
  }

  return ordered;
}

function ShopPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(productListQuery(search));
  const { data: recent } = useSuspenseQuery(recentProductsQuery);
  const { data: categories } = useSuspenseQuery(categoriesQuery);
  const { data: showcaseSettings } = useSuspenseQuery(showcaseSettingsQuery);
  const { data: demoSeeded } = useSuspenseQuery(demoSeedQuery);
  const showcaseProducts = filterShowcaseProducts(recent, showcaseSettings);
  const [text, setText] = useState(search.q ?? "");

  function update(patch: ShopPatch) {
    void navigate({
      to: ".",
      search: (prev) => cleanSearch({ ...prev, ...patch }),
      replace: true,
      resetScroll: false,
    });
  }

  // Sync input when URL search changes externally (e.g., clicking Logo or Clear filters).
  useEffect(() => {
    setText(search.q ?? "");
  }, [search.q]);

  // Typing updates the filter after a short pause, so each keystroke does not reload the list.
  useEffect(() => {
    if (text.trim() === (search.q ?? "")) return;
    const timer = window.setTimeout(() => update({ q: text }), 300);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  const hasFilters = Boolean(search.q || search.category || search.platform);
  const shown = data.items.length;
  const categoryGroups = groupProductsByCategory(data.items, categories);

  return (
    <div>
      <section className="relative overflow-hidden border-b">
        <div className="absolute inset-0 bg-brand-wash opacity-70" aria-hidden="true" />
        <div className="relative mx-auto max-w-6xl px-4 pt-6 sm:pt-8">
          <h1 className="sr-only">Zed Store</h1>
          <div className="search-travel-border max-w-xl">
            <div className="relative z-10 rounded-full bg-background">
              <Search
                className="pointer-events-none absolute left-4 top-1/2 z-20 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Search products or niche"
                aria-label="Search products or niche"
                maxLength={100}
                className="h-11 rounded-full border-0 bg-background pl-11 pr-4 text-base shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
              />
            </div>
          </div>
        </div>
        <div className="relative pb-6 sm:pb-8">
          <DealMarquee products={showcaseProducts} showDemoFallback={!demoSeeded} />
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="space-y-3">
          <div
            className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="group"
            aria-label="Category"
          >
            <Chip active={!search.category} onClick={() => update({ category: undefined })}>
              All categories
            </Chip>
            {categories.map((c) => (
              <Chip
                key={c.value}
                active={search.category === c.value}
                onClick={() => update({ category: c.value })}
              >
                {c.label}
              </Chip>
            ))}
          </div>
          <div
            className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="group"
            aria-label="Platform"
          >
            <Chip active={!search.platform} onClick={() => update({ platform: undefined })}>
              All platforms
            </Chip>
            {PLATFORMS.map((p) => (
              <Chip
                key={p.value}
                active={search.platform === p.value}
                onClick={() => update({ platform: p.value })}
              >
                {p.label}
              </Chip>
            ))}
          </div>
        </div>

        <div className="mb-5 mt-6 flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {data.total} {data.total === 1 ? "product" : "products"}
          </p>
          {hasFilters ? (
            <Button
              variant="ghost"
              size="sm"
              className="rounded-full"
              onClick={() => {
                setText("");
                void navigate({ to: ".", search: {}, replace: true, resetScroll: false });
              }}
            >
              <X /> Clear filters
            </Button>
          ) : null}
        </div>

        {shown > 0 ? (
          <div className="space-y-12">
            {categoryGroups.map((group, groupIndex) => (
              <section
                key={group.value}
                aria-labelledby={`cat-heading-${group.value}`}
                className="space-y-4"
              >
                <div className="flex items-baseline justify-between gap-3 border-b pb-2.5">
                  <h2
                    id={`cat-heading-${group.value}`}
                    className="font-display text-xl font-extrabold tracking-tight sm:text-2xl"
                  >
                    {group.label}
                  </h2>
                  <span className="shrink-0 text-xs font-medium text-muted-foreground">
                    {group.items.length} {group.items.length === 1 ? "item" : "items"}
                  </span>
                </div>
                <ProductGrid
                  products={group.items}
                  priorityCount={groupIndex === 0 ? 4 : 0}
                  categories={categories}
                />
              </section>
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed p-12 text-center">
            <p className="font-semibold">No products match</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try a different search or clear the filters.
            </p>
          </div>
        )}
      </div>

      <section
        id="about-zedbuy"
        aria-labelledby="about-zedbuy-heading"
        className="mt-6 border-t bg-card/40"
      >
        <div className="mx-auto max-w-6xl px-4 py-14 sm:py-16">
          <div className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-widest text-primary">
              About Zedbuy
            </p>
            <h2
              id="about-zedbuy-heading"
              className="mt-3 font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl"
            >
              We pick the best products — not random ones.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
              No endless junk. No filler listings. Every product on Zedbuy is hand-selected from
              Amazon, Flipkart and Meesho for real utility, solid build, and honest value. If it is
              not worth buying, it does not make the page.
            </p>
          </div>

          <div className="mt-10 grid gap-6 border-t pt-8 sm:grid-cols-3">
            <div>
              <h3 className="font-display text-base font-bold">Curated, not crowded</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                Fewer products, sharper picks. You spend seconds choosing instead of hours scrolling.
              </p>
            </div>
            <div>
              <h3 className="font-display text-base font-bold">Three platforms, one filter</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                Handpicked finds from Amazon, Flipkart and Meesho organized neatly by category and niche.
              </p>
            </div>
            <div>
              <h3 className="font-display text-base font-bold">Direct checkout</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                Tap Buy and complete your order directly on the official platform you already trust.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section
        id="request-listing"
        aria-labelledby="request-listing-heading"
        className="border-t"
      >
        <div className="mx-auto max-w-3xl px-4 py-14 sm:py-16">
          <p className="text-xs font-bold uppercase tracking-widest text-primary">
            New product listing
          </p>
          <h2
            id="request-listing-heading"
            className="mt-2 font-display text-2xl font-extrabold tracking-tight sm:text-3xl"
          >
            Want a product added to Zedbuy?
          </h2>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">
            Send us the product name or link from Amazon, Flipkart or Meesho. If it passes our pick
            bar, we'll list it here.
          </p>
          <ListingRequestForm idPrefix="shop-listing" />
        </div>
      </section>
    </div>
  );
}
