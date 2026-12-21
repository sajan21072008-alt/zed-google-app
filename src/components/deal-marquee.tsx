import { Link } from "@tanstack/react-router";

import { formatPrice, safeImageUrl, type Product } from "@/lib/catalog";

interface ShowcaseCardItem {
  id: string;
  name: string;
  price: number;
  image: string;
  category: string;
  isDemo?: boolean;
}

const DEMO_SHOWCASE_ITEMS: readonly ShowcaseCardItem[] = [
  {
    id: "demo-headphones",
    name: "Wireless Noise-Cancelling Headphones",
    price: 2499,
    image: "/images/demo-headphones.jpg",
    category: "electronics",
    isDemo: true,
  },
  {
    id: "demo-smartwatch",
    name: "Smartwatch with AMOLED Display",
    price: 1799,
    image: "/images/demo-smartwatch.jpg",
    category: "electronics",
    isDemo: true,
  },
  {
    id: "demo-earbuds",
    name: "Compact True Wireless Earbuds",
    price: 1299,
    image: "/images/demo-earbuds.jpg",
    category: "accessories",
    isDemo: true,
  },
  {
    id: "demo-kurta",
    name: "Block-Print Cotton Kurta",
    price: 549,
    image: "/images/demo-kurta.jpg",
    category: "fashion",
    isDemo: true,
  },
];

/** Fewest cards in one loop, so the strip is always wider than the screen. */
const MIN_LOOP_ITEMS = 8;
const SECONDS_PER_ITEM = 4;
const CARD_TILTS = ["-rotate-2", "rotate-2", "-rotate-1"];

function TravellingPhotoCard({
  item,
  index,
  eager = false,
}: {
  item: ShowcaseCardItem;
  index: number;
  eager?: boolean;
}) {
  const tilt = CARD_TILTS[index % CARD_TILTS.length] ?? "";
  const stagger = index % 2 === 1 ? "mt-5" : "";
  const className = `block w-40 shrink-0 overflow-hidden rounded-3xl border bg-card shadow-glow transition duration-300 hover:z-10 hover:scale-105 hover:rotate-0 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring sm:w-48 md:w-52 ${tilt} ${stagger}`;

  const content = (
    <>
      <span className="block aspect-square w-full overflow-hidden bg-muted">
        {item.image ? (
          <img
            src={item.image}
            alt={item.name}
            loading={eager ? "eager" : "lazy"}
            fetchPriority={eager && index === 0 ? "high" : "auto"}
            decoding="async"
            className="size-full object-cover"
          />
        ) : null}
      </span>
      <span className="block p-2.5 sm:p-3">
        <span className="block truncate text-xs font-semibold sm:text-sm">{item.name}</span>
        <span className="block font-display text-sm font-bold">{formatPrice(item.price)}</span>
      </span>
    </>
  );

  if (item.isDemo) {
    return (
      <Link to="/" search={{ category: item.category }} className={className}>
        {content}
      </Link>
    );
  }

  return (
    <Link to="/product/$productId" params={{ productId: item.id }} className={className}>
      {content}
    </Link>
  );
}

export function DealMarquee({
  products,
  showDemoFallback = true,
}: {
  products: Product[];
  showDemoFallback?: boolean;
}) {
  const liveItems: ShowcaseCardItem[] = products
    .map((p) => {
      const image = safeImageUrl(p.images[0]);
      if (!image) return null;
      return {
        id: p.id,
        name: p.name,
        price: p.price,
        image,
        category: p.category,
      };
    })
    .filter((item): item is ShowcaseCardItem => item !== null);

  const items = liveItems.length > 0 ? liveItems : showDemoFallback ? DEMO_SHOWCASE_ITEMS : [];
  if (items.length === 0) return null;

  const repeats = Math.ceil(MIN_LOOP_ITEMS / items.length);
  const loop = Array.from({ length: repeats }, () => items).flat();

  return (
    <section
      aria-label="Product showcase"
      data-testid="recent-marquee"
      className="relative mt-6 overflow-hidden py-4 [mask-image:linear-gradient(to_right,transparent,black_5%,black_95%,transparent)]"
    >
      <div
        data-testid="recent-marquee-track"
        className="animate-marquee flex w-max items-start"
        style={{ animationDuration: `${loop.length * SECONDS_PER_ITEM}s` }}
      >
        <div className="flex shrink-0 items-start gap-4 pr-4 sm:gap-5 sm:pr-5">
          {loop.map((item, i) => (
            <TravellingPhotoCard key={`${item.id}-${i}`} item={item} index={i} eager={i < 4} />
          ))}
        </div>
        {/* Second copy keeps the continuous scroll seamless. */}
        <div
          className="flex shrink-0 items-start gap-4 pr-4 sm:gap-5 sm:pr-5"
          aria-hidden="true"
          inert
        >
          {loop.map((item, i) => (
            <TravellingPhotoCard key={`dup-${item.id}-${i}`} item={item} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
