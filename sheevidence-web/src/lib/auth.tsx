import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { API_URL, USE_MOCK } from "./config";
import { ApiError } from "./errors";
import { supabase } from "./supabase";
import type { User } from "./types";

interface Auth {
  user: User | null;
  ready: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<{ needsConfirm: boolean }>;
  signInDemo: (email: string) => void;
  signOut: () => Promise<void>;
  /** Email a password-reset link. Its expiry (30 min) is set in Supabase: Email OTP expiration = 1800. */
  requestPasswordReset: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  /** One click for judges: a fresh private demo account with sample records (deleted after 24 hours). */
  startDemo: () => Promise<void>;
  /** True when the signed-in account is a demo account. */
  isDemo: boolean;
}

export const DEMO_DOMAIN = "demo.sheevidence.example";

const Ctx = createContext<Auth | null>(null);

// Stable fake id per demo email so "user A cannot see user B" can be shown in mock mode.
function demoId(email: string) {
  let h = 0;
  for (const ch of email.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return `demo-${(h >>> 0).toString(16)}`;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (USE_MOCK || !supabase) {
      const raw = sessionStorage.getItem("mock-user");
      setUser(raw ? (JSON.parse(raw) as User) : null);
      setReady(true);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user;
      setUser(u ? { id: u.id, email: u.email ?? "" } : null);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, session) => {
      const u = session?.user;
      setUser(u ? { id: u.id, email: u.email ?? "" } : null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const value: Auth = {
    user,
    ready,
    isDemo: !!user?.email.endsWith(`@${DEMO_DOMAIN}`),
    async startDemo() {
      if (USE_MOCK || !supabase) {
        value.signInDemo(`judge@${DEMO_DOMAIN}`);
        return;
      }
      let res: Response;
      try {
        res = await fetch(`${API_URL}/api/public/demo`, { method: "POST" });
      } catch {
        throw new ApiError(0, "network", "network");
      }
      if (!res.ok) throw new ApiError(res.status, "demo");
      const { email, password } = (await res.json()) as { email: string; password: string };
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    },
    async signIn(email, password) {
      if (!supabase) throw new Error("Supabase not configured");
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    },
    async signUp(email, password) {
      if (!supabase) throw new Error("Supabase not configured");
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) throw error;
      return { needsConfirm: !data.session };
    },
    signInDemo(email) {
      const u: User = { id: demoId(email || "demo@example.com"), email: email || "demo@example.com" };
      sessionStorage.setItem("mock-user", JSON.stringify(u));
      setUser(u);
    },
    async signOut() {
      if (supabase) await supabase.auth.signOut();
      sessionStorage.removeItem("mock-user");
      setUser(null);
    },
    async requestPasswordReset(email) {
      if (!supabase) return;
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
    },
    async updatePassword(password) {
      if (!supabase) throw new Error("Supabase not configured");
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth outside AuthProvider");
  return c;
}