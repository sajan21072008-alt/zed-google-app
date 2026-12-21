import { describe, expect, it } from "vitest";

import {
  buyLabel,
  discountPercent,
  formatPrice,
  productInputSchema,
  safeHref,
  safeImageUrl,
} from "@/lib/catalog";

const valid = {
  name: "Wireless Headphones",
  description: "",
  price: 2499,
  original_price: null,
  category: "electronics",
  platform: "amazon",
  affiliate_url: "https://www.amazon.in/dp/EXAMPLE?tag=zed-21",
  images: ["https://example.com/a.jpg"],
  is_featured: false,
  is_trending: false,
};

describe("buy button", () => {
  it("names the platform the purchase happens on", () => {
    expect(buyLabel("amazon")).toBe("Buy on Amazon");
    expect(buyLabel("flipkart")).toBe("Buy on Flipkart");
    expect(buyLabel("meesho")).toBe("Buy on Meesho");
  });
});

describe("prices", () => {
  it("shows rupees without paise", () => {
    expect(formatPrice(1299)).toBe("₹1,299");
  });

  it("shows a discount only when the original price is higher", () => {
    expect(discountPercent(2499, 4999)).toBe(50);
    expect(discountPercent(999, 999)).toBeNull();
    expect(discountPercent(999, null)).toBeNull();
  });
});

describe("adding a product", () => {
  it("accepts a name, image, price and affiliate link", () => {
    expect(productInputSchema.safeParse(valid).success).toBe(true);
  });

  it("needs a real affiliate link", () => {
    expect(productInputSchema.safeParse({ ...valid, affiliate_url: "amazon.in/dp/x" }).success).toBe(false);
  });

  it("only allows Amazon, Flipkart or Meesho", () => {
    expect(productInputSchema.safeParse({ ...valid, platform: "myntra" }).success).toBe(false);
  });

  it("needs at least one image", () => {
    expect(productInputSchema.safeParse({ ...valid, images: [] }).success).toBe(false);
  });
});

describe("safe URL and image validation", () => {
  it("allows valid external links and rejects unsafe schemes or embedded credentials", () => {
    expect(safeHref("https://www.amazon.in/dp/B0EXAMPLE")).toBe("https://www.amazon.in/dp/B0EXAMPLE");
    expect(safeHref("javascript:alert(1)")).toBeNull();
    expect(safeHref("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(safeHref("https://user:pass@evil.example/item")).toBeNull();
    expect(safeHref('https://example.com/"onclick=alert(1)')).toBeNull();
  });

  it("allows https images and flat /images/ assets while blocking traversal and data URLs", () => {
    expect(safeImageUrl("https://cdn.example.com/photo.jpg")).toBe(
      "https://cdn.example.com/photo.jpg",
    );
    expect(safeImageUrl("/images/demo-headphones.jpg")).toBe("/images/demo-headphones.jpg");
    expect(safeImageUrl("/api/public/fb-image/abc123XYZ_456")).toBe(
      "/api/public/fb-image/abc123XYZ_456",
    );
    expect(safeImageUrl("/api/public/fb-image/../secret")).toBeNull();
    expect(safeImageUrl("/api/public/fb-image/short")).toBeNull();
    expect(safeImageUrl("/images/../secret.jpg")).toBeNull();
    expect(safeImageUrl("/images/sub/photo.jpg")).toBeNull();
    expect(safeImageUrl("http://insecure.example.com/photo.jpg")).toBeNull();
    expect(safeImageUrl("javascript:alert(1)")).toBeNull();
    expect(safeImageUrl("data:image/svg+xml,<svg onload=alert(1)>")).toBeNull();
  });
});
