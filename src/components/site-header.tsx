import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";

import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { signOut } from "firebase/auth";
import { useAuth } from "@/hooks/use-auth";
import { auth, isBootstrappedAdminEmail } from "@/lib/firebase";

const navLink =
  "rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[status=active]:bg-secondary data-[status=active]:text-foreground";

export function SiteHeader() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const isAdmin = user ? isBootstrappedAdminEmail(user.email, user.emailVerified) : false;

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await signOut(auth);
    void navigate({ to: "/", replace: true });
  }

  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4">
        <Link to="/" aria-label="Zed Store home" className="shrink-0">
          <Logo />
        </Link>
        <nav className="ml-auto flex items-center gap-0.5 sm:gap-1" aria-label="Main">
          <Link to="/" className={navLink} activeOptions={{ exact: true }}>
            Shop
          </Link>
          {isAdmin ? (
            <Link to="/admin" className={navLink}>
              Admin
            </Link>
          ) : null}
          {!user ? (
            <Link
              to="/auth"
              className="ml-1 inline-flex h-9 items-center rounded-full bg-brand-gradient px-4 text-sm font-semibold text-on-brand transition duration-200 hover:brightness-110"
            >
              Login
            </Link>
          ) : null}
        </nav>
        <ThemeToggle />
        {user ? (
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full"
            onClick={() => void handleSignOut()}
            aria-label="Sign out"
          >
            <LogOut />
          </Button>
        ) : null}
      </div>
    </header>
  );
}
