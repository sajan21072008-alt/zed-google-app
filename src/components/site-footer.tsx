import { Link } from "@tanstack/react-router";

import { Logo } from "@/components/logo";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t bg-card/50">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-[1.4fr_1fr]">
        <div className="space-y-3">
          <Logo />
          <p className="max-w-md text-sm text-muted-foreground">
            Zed Store earns a commission when you buy through links on this site, at no extra cost to you. As
            an Amazon Associate we earn from qualifying purchases. Your purchase is completed on Amazon,
            Flipkart or Meesho.
          </p>
        </div>
        <nav className="flex flex-wrap content-start gap-x-6 gap-y-2 text-sm sm:justify-end" aria-label="Footer">
          <Link to="/" className="text-muted-foreground transition-colors hover:text-foreground">
            Shop
          </Link>
          <Link to="/about" className="text-muted-foreground transition-colors hover:text-foreground">
            About & contact
          </Link>
          <Link to="/about" hash="disclosure" className="text-muted-foreground transition-colors hover:text-foreground">
            Affiliate disclosure
          </Link>
        </nav>
      </div>
    </footer>
  );
}
