import { z } from "zod";

export interface Product {
  id: string;
  name: string;
  description: string;
  niche: string;
  brand: string;
  price: number;
  original_price: number | null;
  images: string[];
  category: string;
  platform: string;
  affiliate_url: string;
  is_featured: boolean;
  is_trending: boolean;
  created_at: string;
  updated_at: string;
}

export interface CategoryItem {
  value: string;
  label: string;
  isCustom?: boolean;
  isStored?: boolean;
  hidden?: boolean;
}

export interface ShowcaseSettings {
  category: string;
  brand: string;
  platform: string;
  updated_at: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  message: string;
  created_at: string;
}

export const CATEGORIES: readonly CategoryItem[] = [
  { value: "electronics", label: "Electronics" },
  { value: "accessories", label: "Accessories" },
  { value: "mobile", label: "Mobile" },
  { value: "fashion", label: "Fashion" },
  { value: "home", label: "Home" },
  { value: "beauty", label: "Beauty" },
] as const;

export const PLATFORMS = [
  { value: "amazon", label: "Amazon" },
  { value: "flipkart", label: "Flipkart" },
  { value: "meesho", label: "Meesho" },
] as const;

export type PlatformValue = (typeof PLATFORMS)[number]["value"];

export const CATEGORY_SLUG_REGEX = /^[a-z0-9][a-z0-9_-]*$/;

export function isCategorySlug(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length >= 1 &&
    value.length <= 50 &&
    CATEGORY_SLUG_REGEX.test(value)
  );
}

export function isCategory(value: unknown): value is string {
  return isCategorySlug(value);
}

export function isPlatform(value: unknown): value is PlatformValue {
  return PLATFORMS.some((p) => p.value === value);
}

export function slugifyCategory(label: string): string {
  return label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
}

export function mergeCategories(stored: CategoryItem[]): CategoryItem[] {
  const seen = new Map<string, CategoryItem>();
  for (const c of CATEGORIES) {
    seen.set(c.value, { value: c.value, label: c.label, isCustom: false, isStored: false });
  }
  for (const c of stored) {
    if (!isCategorySlug(c.value)) continue;
    const isBuiltIn = CATEGORIES.some((d) => d.value === c.value);
    if (c.hidden) {
      seen.delete(c.value);
      continue;
    }
    seen.set(c.value, {
      value: c.value,
      label: c.label,
      isCustom: !isBuiltIn,
      isStored: true,
    });
  }
  return Array.from(seen.values());
}

export function categoryLabel(value: string, categories?: readonly CategoryItem[]): string {
  const list = categories ?? CATEGORIES;
  const match = list.find((c) => c.value === value);
  if (match) return match.label;
  return value
    .replace(/[-_]+/g, " ")
    .replace(/^\w/, (ch) => ch.toUpperCase());
}

export function platformLabel(value: string): string {
  return PLATFORMS.find((p) => p.value === value)?.label ?? value;
}

/** Text on the button that opens the affiliate link. */
export function buyLabel(platform: string): string {
  return `Buy on ${platformLabel(platform)}`;
}

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function formatPrice(amount: number): string {
  return inr.format(amount);
}

/** Whole-number discount, or null when there is no higher original price. */
export function discountPercent(price: number, originalPrice: number | null): number | null {
  if (originalPrice === null || originalPrice <= price || originalPrice <= 0) return null;
  return Math.round((1 - price / originalPrice) * 100);
}

/** Escapes the wildcard characters of a text search. */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export const categoryInputSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, "Enter a category name")
    .max(50, "Keep the category name under 50 characters"),
  value: z
    .string()
    .trim()
    .min(1, "Use letters or numbers in the category name")
    .max(50, "Keep the category slug under 50 characters")
    .regex(CATEGORY_SLUG_REGEX, "Use lowercase letters, numbers, hyphens or underscores"),
});

export const showcaseSettingsSchema = z.object({
  category: z
    .string()
    .trim()
    .max(50, "Keep the category under 50 characters")
    .refine((v) => v === "" || isCategorySlug(v), "Choose a valid category"),
  brand: z.string().trim().max(60, "Keep the brand filter under 60 characters"),
  platform: z.enum(["", "amazon", "flipkart", "meesho"], { message: "Choose a platform" }),
});

export type ShowcaseSettingsInput = z.infer<typeof showcaseSettingsSchema>;

const LOCAL_DEMO_IMAGE_REGEX = /^\/images\/[a-zA-Z0-9][a-zA-Z0-9._-]*\.(jpg|jpeg|png|webp|avif)$/;
const FIRESTORE_IMAGE_REGEX = /^\/api\/public\/fb-image\/[a-zA-Z0-9_-]{8,64}$/;

/** Validates external links with URL parsing, rejecting unsafe schemes, credentials, and markup characters. */
export function safeHref(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length < 8 || trimmed.length > 2000) return null;
  if (/[\s"'<>]/.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (parsed.username || parsed.password) return null;
    if (!parsed.hostname) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/** Allows only valid https:// image URLs, flat /images/ demo assets, or Firestore image paths. */
export function safeImageUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length < 8 || trimmed.length > 2000) return null;
  if (/[\s"'<>]/.test(trimmed)) return null;
  if (LOCAL_DEMO_IMAGE_REGEX.test(trimmed) || FIRESTORE_IMAGE_REGEX.test(trimmed)) {
    return trimmed.includes("..") ? null : trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    if (!parsed.hostname) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

const imageRef = z
  .string()
  .trim()
  .min(8, "Image links must start with https:// or /images/")
  .max(2000, "Keep image links under 2000 characters")
  .refine((v) => safeImageUrl(v) !== null, "Image links must start with https:// or /images/");

export const productInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Add a product name")
    .max(200, "Keep the name under 200 characters"),
  description: z.string().trim().max(2000, "Keep the description under 2000 characters"),
  niche: z
    .string()
    .trim()
    .max(80, "Keep the niche under 80 characters")
    .optional()
    .default(""),
  brand: z
    .string()
    .trim()
    .max(60, "Keep the brand under 60 characters")
    .optional()
    .default(""),
  price: z
    .number({ message: "Enter a price" })
    .finite("Enter a valid price")
    .min(0, "Price cannot be negative")
    .max(99999999),
  original_price: z
    .number()
    .finite("Enter a valid price")
    .min(0, "Price cannot be negative")
    .max(99999999)
    .nullable(),
  category: z
    .string()
    .trim()
    .min(1, "Choose a category")
    .max(50, "Keep the category under 50 characters")
    .regex(CATEGORY_SLUG_REGEX, "Choose a valid category"),
  platform: z.enum(["amazon", "flipkart", "meesho"], { message: "Choose a platform" }),
  affiliate_url: z
    .string()
    .trim()
    .min(8, "Enter the full affiliate link, starting with https://")
    .max(2000)
    .refine(
      (v) => safeHref(v) !== null,
      "Enter a valid affiliate link starting with https://",
    ),
  images: z.array(imageRef).min(1, "Add at least one image").max(8, "Up to 8 images"),
  is_featured: z.boolean(),
  is_trending: z.boolean(),
});

export type ProductInput = z.infer<typeof productInputSchema>;
