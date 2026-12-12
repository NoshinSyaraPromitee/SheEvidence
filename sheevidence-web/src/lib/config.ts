const env = import.meta.env;

export const SUPABASE_URL = (env.VITE_SUPABASE_URL as string | undefined) ?? "";
export const SUPABASE_ANON_KEY = (env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? "";
export const API_URL = ((env.VITE_API_URL as string | undefined) ?? "").replace(/\/$/, "");

// Mock mode if asked for, or if Supabase isn't configured yet.
export const USE_MOCK =
  env.VITE_USE_MOCK === "true" || !SUPABASE_URL || !SUPABASE_ANON_KEY;

export const ALLOWED_MIME = ["image/png", "image/jpeg", "image/webp", "application/pdf"];
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const CONSENT_VERSION = "2026-12-v1";
export const QUICK_EXIT_URL = "https://www.google.com/search?q=weather+today";