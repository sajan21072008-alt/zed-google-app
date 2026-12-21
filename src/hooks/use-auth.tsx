import { createContext, useContext } from "react";

export interface AuthUser {
  id: string;
  email: string;
  emailVerified: boolean;
  displayName: string | null;
  photoURL: string | null;
}

export interface AuthState {
  /** False until Firebase Auth has finished reading the saved session. */
  ready: boolean;
  user: AuthUser | null;
}

const AuthContext = createContext<AuthState>({ ready: false, user: null });

export const AuthProvider = AuthContext.Provider;

export function useAuth(): AuthState {
  return useContext(AuthContext);
}
