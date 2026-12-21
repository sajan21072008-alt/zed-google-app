import { createFileRoute } from "@tanstack/react-router";

import { ListingRequestForm } from "@/components/listing-request-form";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About, contact & affiliate disclosure — Zed Store" },
      {
        name: "description",
        content:
          "What Zed Store is, how buying through Amazon, Flipkart and Meesho links works, our affiliate disclosure, and how to contact us.",
      },
      { property: "og:title", content: "About, contact & affiliate disclosure — Zed Store" },
      {
        property: "og:description",
        content: "How Zed Store works, our affiliate disclosure, and a form to get in touch.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AboutPage,
});

function AboutPage() {
  return (
    <div>
      <section className="relative overflow-hidden border-b">
        <div className="absolute inset-0 bg-brand-wash opacity-70" aria-hidden="true" />
        <div className="relative mx-auto max-w-3xl px-4 py-12">
          <h1 className="text-4xl font-extrabold sm:text-5xl">About Zedbuy</h1>
          <p className="mt-4 text-lg text-muted-foreground">
            We pick the best products — not random ones. Every item from Amazon, Flipkart and Meesho
            is selected for real utility and quality, then linked directly to the platform where you
            buy it as usual.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-3xl space-y-12 px-4 py-12">
        <section
          id="disclosure"
          className="scroll-mt-24 rounded-3xl border bg-card p-6 shadow-card sm:p-8"
        >
          <h2 className="text-2xl font-bold">Affiliate disclosure</h2>
          <div className="mt-4 space-y-3 text-muted-foreground">
            <p>
              Zedbuy uses affiliate links. When you click a "Buy on Amazon", "Buy on Flipkart" or
              "Buy on Meesho" button and make a purchase, we may earn a commission from that
              platform. This costs you nothing extra.
            </p>
            <p>As an Amazon Associate we earn from qualifying purchases.</p>
            <p>
              Your order, payment, delivery and returns are handled by the platform you buy from,
              under its own terms. Prices and availability can change, so the platform's page always
              shows the current price.
            </p>
          </div>
        </section>

        <section aria-labelledby="contact-heading">
          <h2 id="contact-heading" className="text-2xl font-bold">
            Request a new product listing
          </h2>
          <p className="mt-2 text-muted-foreground">
            Want a specific product added to Zedbuy? Drop the details below and we'll review it.
          </p>
          <ListingRequestForm
            idPrefix="about-contact"
            messageLabel="Message or product link"
            messagePlaceholder="Share the product name, Amazon/Flipkart/Meesho link, or your message…"
            submitLabel="Send message"
            successTitle="Thanks, your message has been sent."
            resetLabel="Send another message"
          />
        </section>
      </div>
    </div>
  );
}
