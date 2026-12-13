import { API_URL, USE_MOCK } from "./config";
import { uiText, type UiKey } from "./uiText";

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export type ErrorKind =
  | "offline" | "timeout" | "auth" | "forbidden" | "notFound" | "tooBig" | "badType"
  | "invalid" | "rateLimit" | "server" | "ai" | "crash" | "unknown";

/** Sort any failure into a kind, so every screen can show a plain, translated message. */
export function errorKind(e: unknown): ErrorKind {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return "offline";
  if (e instanceof ApiError) {
    if (e.status === 0) return e.code === "timeout" ? "timeout" : "offline";
    if (e.status === 401) return "auth";
    if (e.status === 403) return "forbidden";
    if (e.status === 404 || e.status === 410) return "notFound";
    if (e.status === 413) return "tooBig";
    if (e.status === 415) return "badType";
    if (e.status === 400 || e.status === 422) return "invalid";
    if (e.status === 429) return "rateLimit";
    if (e.status === 502) return "ai";
    if (e.status >= 500) return "server";
  }
  const status = (e as { status?: number } | null)?.status;
  if (typeof status === "number" && status === 429) return "rateLimit";
  if (e instanceof TypeError && /fetch|network|load failed/i.test(e.message)) return "offline";
  return "unknown";
}

const TITLE: Record<ErrorKind, UiKey> = {
  offline: "offlineTitle", timeout: "timeoutTitle", auth: "authTitle", forbidden: "forbiddenTitle",
  notFound: "notFoundTitle", tooBig: "tooBigTitle", badType: "badTypeTitle", invalid: "invalidTitle",
  rateLimit: "rateTitle", server: "serverTitle", ai: "aiTitle", crash: "crashTitle", unknown: "unknownTitle",
};
const BODY: Record<ErrorKind, UiKey> = {
  offline: "offlineBody", timeout: "timeoutBody", auth: "authBody", forbidden: "forbiddenBody",
  notFound: "notFoundBody", tooBig: "tooBigBody", badType: "badTypeBody", invalid: "invalidBody",
  rateLimit: "rateBody", server: "serverBody", ai: "aiBody", crash: "crashBody", unknown: "unknownBody",
};
export const errorTitle = (k: ErrorKind) => uiText(TITLE[k]);
export const errorBody = (k: ErrorKind) => uiText(BODY[k]);

/** Supabase sign-in errors, in plain words. */
function authMessage(msg: string): string | null {
  if (/invalid login credentials/i.test(msg)) return uiText("wrongLogin");
  if (/already registered|already exists/i.test(msg)) return uiText("emailTaken");
  if (/password should|weak password|at least/i.test(msg)) return uiText("weakPassword");
  if (/email not confirmed/i.test(msg)) return uiText("notConfirmed");
  if (/rate limit|too many/i.test(msg)) return uiText("rateBody");
  if (/expired|invalid.*(token|link)|otp/i.test(msg)) return uiText("linkExpired");
  return null;
}

/** One short, translated sentence for any error. Never shows technical details. */
export function errorMessage(e: unknown): string {
  const kind = errorKind(e);
  if (kind !== "unknown") return errorBody(kind);
  if (e instanceof Error) {
    const auth = authMessage(e.message);
    if (auth) return auth;
    // Messages the app wrote itself (already plain and translated) pass through; technical ones don't.
    if (e.name === "Error" && !/[{}<>]|undefined|null|exception|failed to/i.test(e.message) && e.message.length < 200) return e.message;
  }
  return errorBody("unknown");
}

/** Tell the server a page broke (kind and route only: no record content, no personal data). */
export function reportError(kind: string, e: unknown) {
  const message = (e instanceof Error ? `${e.name}: ${e.message}` : String(e)).slice(0, 280);
  const path = window.location.pathname.replace(/[0-9a-f-]{16,}/gi, "{id}").slice(0, 110);
  if (USE_MOCK) {
    console.error("[report]", kind, message, path);
    return;
  }
  try {
    void fetch(`${API_URL}/api/client-errors`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, message, path }),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    /* reporting must never break the page */
  }
}