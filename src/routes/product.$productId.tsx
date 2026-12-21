import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, type ErrorComponentProps } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { useState } from "react";

import { BuyButton } from "@/components/buy-button";
import { PlatformBadge } from "@/components/platform-badge";
import { ProductGrid } from "@/components/product-card";
import { categoryLabel, formatPrice, platformLabel, safeImageUrl } from "@/lib/catalog";
import { categoriesQuery, productQuery, relatedProductsQuery } from "@/lib/products.queries";
import { cn } from "@/lib/utils";

const PRODUCT_ID = /^[a-zA-Z0-9_-]{1,128}$/;

export const Route = createFileRoute("/product/$productId")({
  loader: async ({ context, params }) => {
    if (!PRODUCT_ID.test(params.productId)) throw notFound();
    const product = await context.queryClient.ensureQueryData(productQuery(params.productId));
    if (!product) throw notFound();
    await Promise.all([
      context.queryClient.ensureQueryData(relatedProductsQuery(product.category, product.id)),
      context.queryClient.ensureQueryData(categoriesQuery),
    ]);
    return { name: product.name, description: product.description, platform: product.platform };
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return { meta: [{ title: "Product — Zed Store" }, { name: "robots", content: "noindex" }] };
    }
    const title = `${loaderData.name} — Zed Store`;
    const description =
      loaderData.description.slice(0, 150) ||
      `See ${loaderData.name} on Zed Store and buy it on ${platformLabel(loaderData.platform)}.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "product" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: ProductPage,
  errorComponent: ProductError,
  notFoundComponent: ProductNotFound,
});

function ProductError({ error }: ErrorComponentProps) {
  console.error(error);
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-2xl font-bold">We couldn't load this product</h1>
      <p className="mt-2 text-muted-foreground">Please refresh the page to try again.</p>
    </div>
  );
}

function ProductNotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-2xl font-bold">Product not found</h1>
      <p className="mt-2 text-muted-foreground">It may have been removed from the store.</p>
      <Link to="/" className="mt-6 inline-flex font-semibold text-primary hover:underline">
        Browse all products
      </Link>
    </div>
  );
}

function ProductPage() {
  const { productId } = Route.useParams();
  const { data: product } = useSuspenseQuery(productQuery(productId));
  const { data: related } = useSuspenseQuery(relatedProductsQuery(product?.category ?? "", productId));
  const { data: categories } = useSuspenseQuery(categoriesQuery);
  const [active, setActive] = useState(0);

  if (!product) return <ProductNotFound />;

  const safeImages = product.images
    .map((src) => safeImageUrl(src))
    .filter((src): src is string => src !== null);
  const mainImage = safeImages[active] ?? safeImages[0] ?? null;
  const platform = platformLabel(product.platform);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
      <Link
        to="/"
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ChevronLeft className="size-4" aria-hidden="true" /> Back to shop
      </Link>

      <div className="mt-5 grid gap-8 md:grid-cols-2 md:gap-12">
        <div>
          <div className="relative overflow-hidden rounded-3xl border bg-muted shadow-card">
            {mainImage ? (
              <img
                src={mainImage}
                alt={product.name}
                fetchPriority="high"
                className="aspect-square w-full object-cover"
              />
            ) : (
              <div className="aspect-square" />
            )}
            <PlatformBadge platform={product.platform} className="absolute left-4 top-4" />
          </div>
          {safeImages.length > 1 ? (
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
              {safeImages.map((src, i) => (
                <button
                  key={`${src}-${i}`}
                  type="button"
                  onClick={() => setActive(i)}
                  aria-label={`Show image ${i + 1}`}
                  aria-pressed={i === active}
                  className={cn(
                    "size-16 shrink-0 overflow-hidden rounded-2xl border-2 transition",
                    i === active ? "border-primary" : "border-transparent opacity-70 hover:opacity-100",
                  )}
                >
                  <img src={src} alt="" loading="lazy" className="size-full object-cover" />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="md:py-4">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Link
              to="/"
              search={{ category: product.category }}
              className="hover:text-primary"
            >
              {categoryLabel(product.category, categories)}
            </Link>
            {product.niche ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-foreground/80">{product.niche}</span>
              </>
            ) : null}
          </div>
          <h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl">{product.name}</h1>

          <div className="mt-5">
            <span className="font-display text-4xl font-extrabold">{formatPrice(product.price)}</span>
          </div>

          {product.description ? (
            <p className="mt-5 whitespace-pre-line leading-relaxed text-muted-foreground">{product.description}</p>
          ) : null}

          <BuyButton product={product} size="lg" className="mt-8 w-full sm:w-auto" />
          <p className="mt-3 text-sm text-muted-foreground">
            You'll finish your purchase on {platform}. The price shown here can differ from {platform}'s
            current price.
          </p>
        </div>
      </div>

      {related.length > 0 ? (
        <section className="mt-16" aria-labelledby="related-heading">
          <h2 id="related-heading" className="mb-5 text-2xl font-bold">
            More in {categoryLabel(product.category, categories)}
          </h2>
          <ProductGrid products={related} categories={categories} />
        </section>
      ) : null}
    </div>
  );
}
