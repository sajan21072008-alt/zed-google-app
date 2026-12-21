import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { onAuthStateChanged, type User } from "firebase/auth";

import { auth } from "@/lib/firebase";

function getCurrentFirebaseUser(): Promise<User | null> {
  if (auth.currentUser) return Promise.resolve(auth.currentUser);
  return new Promise((resolve) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      unsubscribe();
      resolve(null);
    }, 4000);
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      unsubscribe();
      resolve(user);
    });
  });
}

// Signed-in pages. The Firebase Auth session lives in the browser, so this gate runs there only.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const user = await getCurrentFirebaseUser();
    if (!user) throw redirect({ to: "/auth" });
    return {
      userId: user.uid,
      userEmail: user.email ?? "",
      emailVerified: user.emailVerified,
    };
  },
  component: () => <Outlet />,
});
