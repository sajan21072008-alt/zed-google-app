import { queryOptions } from "@tanstack/react-query";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  Timestamp,
  where,
} from "firebase/firestore";

import {
  isCategorySlug,
  isPlatform,
  mergeCategories,
  safeImageUrl,
  type CategoryItem,
  type Product,
  type ShowcaseSettings,
} from "@/lib/catalog";
import { db } from "@/lib/firebase";
import { handleFirestoreError, OperationType } from "@/lib/firestore-errors";

export const PAGE_SIZE = 24;
const PRODUCTS_COLLECTION = "products";
const CATEGORIES_COLLECTION = "categories";
const SETTINGS_COLLECTION = "settings";
const SHOWCASE_DOC_ID = "showcase";

export const DEFAULT_SHOWCASE_SETTINGS: ShowcaseSettings = {
  category: "",
  brand: "",
  platform: "",
  updated_at: "",
};

export interface ProductFilters {
  q?: string;
  category?: string;
  platform?: string;
  page?: number;
}

export function toIsoString(value: unknown): string {
  try {
    if (value instanceof Timestamp) {
      const d = value.toDate();
      return Number.isNaN(d.getTime()) ? new Date(0).toISOString() : d.toISOString();
    }
    if (typeof value === "string") return value;
    if (
      value !== null &&
      typeof value === "object" &&
      "toDate" in value &&
      typeof (value as { toDate: unknown }).toDate === "function"
    ) {
      const d = (value as { toDate: () => Date }).toDate();
      return d instanceof Date && !Number.isNaN(d.getTime())
        ? d.toISOString()
        : new Date(0).toISOString();
    }
  } catch {
    return new Date(0).toISOString();
  }
  return new Date(0).toISOString();
}

function mapProductDoc(id: string, data: Record<string, unknown>): Product {
  const rawPrice = data["price"];
  const rawOriginalPrice = data["original_price"];
  const rawCategory = data["category"];
  const rawPlatform = data["platform"];

  return {
    id,
    name: typeof data["name"] === "string" ? data["name"] : "",
    description: typeof data["description"] === "string" ? data["description"] : "",
    niche: typeof data["niche"] === "string" ? data["niche"] : "",
    brand: typeof data["brand"] === "string" ? data["brand"] : "",
    price: typeof rawPrice === "number" && Number.isFinite(rawPrice) && rawPrice >= 0 ? rawPrice : 0,
    original_price:
      typeof rawOriginalPrice === "number" &&
      Number.isFinite(rawOriginalPrice) &&
      rawOriginalPrice >= 0
        ? rawOriginalPrice
        : null,
    images: Array.isArray(data["images"])
      ? data["images"].map((v) => safeImageUrl(v)).filter((v): v is string => v !== null)
      : [],
    category: isCategorySlug(rawCategory) ? rawCategory : "electronics",
    platform: isPlatform(rawPlatform) ? rawPlatform : "amazon",
    affiliate_url: typeof data["affiliate_url"] === "string" ? data["affiliate_url"] : "",
    is_featured: data["is_featured"] === true,
    is_trending: data["is_trending"] === true,
    created_at: toIsoString(data["created_at"]),
    updated_at: toIsoString(data["updated_at"]),
  };
}

function sortByNewest(a: Product, b: Product): number {
  if (a.created_at > b.created_at) return -1;
  if (a.created_at < b.created_at) return 1;
  return a.id.localeCompare(b.id);
}

/** Starter categories merged with Firestore overrides, custom categories, and hidden deletions. */
export const categoriesQuery = queryOptions({
  queryKey: ["categories"],
  queryFn: async (): Promise<CategoryItem[]> => {
    try {
      const q = query(
        collection(db, CATEGORIES_COLLECTION),
        orderBy("created_at", "asc"),
        limit(100),
      );
      const snap = await getDocs(q);
      const stored: CategoryItem[] = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            value: typeof data["value"] === "string" ? data["value"] : d.id,
            label: typeof data["label"] === "string" ? data["label"] : d.id,
            hidden: data["hidden"] === true,
            isStored: true,
          };
        })
        .filter((c) => Boolean(c.value && c.label));
      return mergeCategories(stored);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, CATEGORIES_COLLECTION);
    }
  },
});

/** Whether starter demo products were already seeded into Firestore once. */
export const demoSeedQuery = queryOptions({
  queryKey: ["settings", "demo_seed"],
  queryFn: async (): Promise<boolean> => {
    const path = `${SETTINGS_COLLECTION}/demo_seed`;
    try {
      const snap = await getDoc(doc(db, SETTINGS_COLLECTION, "demo_seed"));
      return snap.exists() && snap.data()["seeded"] === true;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  },
});

export const featuredProductsQuery = queryOptions({
  queryKey: ["products", "featured"],
  queryFn: async (): Promise<Product[]> => {
    try {
      const q = query(
        collection(db, PRODUCTS_COLLECTION),
        where("is_featured", "==", true),
        limit(24),
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => mapProductDoc(d.id, d.data() as Record<string, unknown>))
        .sort(sortByNewest)
        .slice(0, 8);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, PRODUCTS_COLLECTION);
    }
  },
});

export const trendingProductsQuery = queryOptions({
  queryKey: ["products", "trending"],
  queryFn: async (): Promise<Product[]> => {
    try {
      const q = query(
        collection(db, PRODUCTS_COLLECTION),
        where("is_trending", "==", true),
        limit(24),
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => mapProductDoc(d.id, d.data() as Record<string, unknown>))
        .sort(sortByNewest)
        .slice(0, 8);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, PRODUCTS_COLLECTION);
    }
  },
});

/** Products marked trending or featured, for deals displays. */
export const dealsQuery = queryOptions({
  queryKey: ["products", "deals"],
  queryFn: async (): Promise<Product[]> => {
    try {
      const q = query(
        collection(db, PRODUCTS_COLLECTION),
        orderBy("created_at", "desc"),
        limit(40),
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => mapProductDoc(d.id, d.data() as Record<string, unknown>))
        .filter((p) => p.is_trending || p.is_featured)
        .sort(sortByNewest)
        .slice(0, 12);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, PRODUCTS_COLLECTION);
    }
  },
});

/** Admin-configured filter for the continuously travelling images strip. */
export const showcaseSettingsQuery = queryOptions({
  queryKey: ["settings", "showcase"],
  queryFn: async (): Promise<ShowcaseSettings> => {
    const path = `${SETTINGS_COLLECTION}/${SHOWCASE_DOC_ID}`;
    try {
      const snap = await getDoc(doc(db, SETTINGS_COLLECTION, SHOWCASE_DOC_ID));
      if (!snap.exists()) return DEFAULT_SHOWCASE_SETTINGS;
      const data = snap.data() as Record<string, unknown>;
      return {
        category: typeof data["category"] === "string" ? data["category"] : "",
        brand: typeof data["brand"] === "string" ? data["brand"] : "",
        platform: typeof data["platform"] === "string" ? data["platform"] : "",
        updated_at: toIsoString(data["updated_at"]),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  },
});

export function filterShowcaseProducts(
  products: Product[],
  settings: ShowcaseSettings,
): Product[] {
  const category = settings.category.trim();
  const platform = settings.platform.trim();
  const brandQuery = settings.brand.trim().toLowerCase();

  const validProducts = products.filter((p) => safeImageUrl(p.images[0]) !== null);

  // Products marked Trending always appear first in the continuously travelling line.
  const trending = validProducts.filter((p) => p.is_trending);
  const seen = new Set(trending.map((p) => p.id));

  const filtered = validProducts.filter((p) => {
    if (seen.has(p.id)) return false;
    if (category && p.category !== category) return false;
    if (platform && p.platform !== platform) return false;
    if (brandQuery) {
      const hay = `${p.brand} ${p.name} ${p.niche}`.toLowerCase();
      if (!hay.includes(brandQuery)) return false;
    }
    return true;
  });

  return [...trending, ...filtered].slice(0, 16);
}

/** Most recently added products, sorted newest first. */
export const recentProductsQuery = queryOptions({
  queryKey: ["products", "recent"],
  queryFn: async (): Promise<Product[]> => {
    try {
      const q = query(
        collection(db, PRODUCTS_COLLECTION),
        orderBy("created_at", "desc"),
        limit(100),
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => mapProductDoc(d.id, d.data() as Record<string, unknown>))
        .sort(sortByNewest);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, PRODUCTS_COLLECTION);
    }
  },
});

export function productListQuery(filters: ProductFilters) {
  const page =
    typeof filters.page === "number" && Number.isFinite(filters.page)
      ? Math.max(1, Math.floor(filters.page))
      : null;
  const qText = filters.q?.trim().toLowerCase() ?? "";
  const category = filters.category ?? "";
  const platform = filters.platform ?? "";

  return queryOptions({
    queryKey: ["products", "list", { q: qText, category, platform, page }],
    queryFn: async (): Promise<{ items: Product[]; total: number }> => {
      try {
        const firestoreQuery = query(
          collection(db, PRODUCTS_COLLECTION),
          orderBy("created_at", "desc"),
          limit(200),
        );
        const snap = await getDocs(firestoreQuery);
        let items = snap.docs
          .map((d) => mapProductDoc(d.id, d.data() as Record<string, unknown>))
          .sort(sortByNewest);

        if (category) items = items.filter((p) => p.category === category);
        if (platform) items = items.filter((p) => p.platform === platform);
        if (qText) {
          items = items.filter(
            (p) =>
              p.name.toLowerCase().includes(qText) ||
              p.brand.toLowerCase().includes(qText) ||
              p.niche.toLowerCase().includes(qText) ||
              p.category.toLowerCase().includes(qText),
          );
        }

        const total = items.length;
        return {
          items: page !== null ? items.slice(0, page * PAGE_SIZE) : items,
          total,
        };
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, PRODUCTS_COLLECTION);
      }
    },
  });
}

export function productQuery(id: string) {
  const path = `${PRODUCTS_COLLECTION}/${id}`;
  return queryOptions({
    queryKey: ["products", "detail", id],
    queryFn: async (): Promise<Product | null> => {
      try {
        const snap = await getDoc(doc(db, PRODUCTS_COLLECTION, id));
        if (!snap.exists()) return null;
        return mapProductDoc(snap.id, snap.data() as Record<string, unknown>);
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, path);
      }
    },
  });
}

export function relatedProductsQuery(category: string, excludeId: string) {
  return queryOptions({
    queryKey: ["products", "related", category, excludeId],
    queryFn: async (): Promise<Product[]> => {
      if (!category) return [];
      try {
        const q = query(
          collection(db, PRODUCTS_COLLECTION),
          where("category", "==", category),
          limit(20),
        );
        const snap = await getDocs(q);
        return snap.docs
          .map((d) => mapProductDoc(d.id, d.data() as Record<string, unknown>))
          .filter((p) => p.id !== excludeId)
          .sort(sortByNewest)
          .slice(0, 4);
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, PRODUCTS_COLLECTION);
      }
    },
  });
}
