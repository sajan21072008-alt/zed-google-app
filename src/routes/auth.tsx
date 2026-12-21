import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { signInWithPopup } from "firebase/auth";
import { useEffect, useState } from "react";

import { Logo } from "@/components/logo";
import { useAuth } from "@/hooks/use-auth";
import { auth, googleProvider, isBootstrappedAdminEmail } from "@/lib/firebase";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Zed Store" },
      { name: "description", content: "Sign in with Google to continue on Zed Store." },
      { property: "og:title", content: "Sign in — Zed Store" },
      { property: "og:description", content: "Sign in with Google to continue on Zed Store." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function GoogleLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" style={{ width: 18, height: 18 }}>
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function AuthPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Route verified admin straight to the dashboard and normal users to the store.
  useEffect(() => {
    if (!user) return;
    const dest = isBootstrappedAdminEmail(user.email, user.emailVerified) ? "/admin" : "/";
    void navigate({ to: dest, replace: true });
  }, [user, navigate]);

  async function handleGoogle() {
    setError("");
    setBusy(true);
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      const signedIn = credential.user;
      const dest = isBootstrappedAdminEmail(signedIn.email, signedIn.emailVerified)
        ? "/admin"
        : "/";
      void navigate({ to: dest, replace: true });
    } catch (err) {
      const code =
        err !== null && typeof err === "object" && "code" in err ? String(err.code) : "";
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
        setError("");
      } else if (code === "auth/popup-blocked") {
        setError("Your browser blocked the sign-in popup. Please allow popups and try again.");
      } else {
        setError("Google sign-in didn't work. Please try again.");
      }
      setBusy(false);
    }
  }

  return (
    <div className="relative">
      <div className="absolute inset-x-0 top-0 h-72 bg-brand-wash opacity-70" aria-hidden="true" />
      <div className="relative mx-auto max-w-md px-4 py-12 sm:py-16">
        <div className="rounded-3xl border bg-card p-6 shadow-card sm:p-8">
          <Logo />
          <h1 className="mt-5 text-2xl font-bold">Sign in</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Continue with your Google account to browse Zed Store.
          </p>

          <button
            type="button"
            onClick={() => void handleGoogle()}
            disabled={busy}
            className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-full border text-sm font-medium transition hover:brightness-95 disabled:opacity-60"
            style={{
              backgroundColor: "#FFFFFF",
              borderColor: "#747775",
              color: "#1F1F1F",
              paddingInline: 12,
              gap: 10,
              lineHeight: "20px",
            }}
          >
            <GoogleLogo />
            {busy ? "Signing in…" : "Continue with Google"}
          </button>

          {error ? (
            <p className="mt-4 text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
        </div>
        <p className="mt-6 text-center text-sm">
          <Link to="/" className="text-muted-foreground hover:text-foreground">
            Back to the store
          </Link>
        </p>
      </div>
    </div>
  );
}
