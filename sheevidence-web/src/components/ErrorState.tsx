import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { useAuth } from "../lib/auth";
import { errorBody, errorKind, errorTitle, type ErrorKind } from "../lib/errors";
import { useUi } from "../lib/uiText";

// One simple line drawing per kind of problem.
const ART: Record<string, string> = {
  offline: "M2 8.8a15 15 0 0 1 4.3-2.6M9.5 5.2A15 15 0 0 1 22 8.8M5 12.6a10 10 0 0 1 3.5-2M15.5 10.6A10 10 0 0 1 19 12.6M8.5 16.4a5 5 0 0 1 7 0M12 20h.01M3 3l18 18",
  timeout: "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z",
  auth: "M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4",
  forbidden: "M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4",
  notFound: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3M8.5 8.5l5 5M13.5 8.5l-5 5",
  rateLimit: "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z",
  other: "M12 3L2 20h20L12 3zM12 9v5M12 17h.01",
};

/** A full error screen: what happened, in plain words, and what to do next. */
export function ErrorState({ error, kind, onRetry, title, body }: {
  error?: unknown;
  kind?: ErrorKind;
  onRetry?: () => void;
  title?: string;
  body?: string;
}) {
  const ui = useUi();
  const nav = useNavigate();
  const { user, signOut } = useAuth();
  const k = kind ?? errorKind(error);
  const retry = onRetry ?? (() => window.location.reload());
  return (
    <section role="alert" className="card mx-auto mt-6 max-w-md space-y-4 py-8 text-center">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="mx-auto h-14 w-14 text-violet-600" fill="none"
        stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d={ART[k] ?? ART.other} />
      </svg>
      <h1 className="text-xl font-bold">{title ?? errorTitle(k)}</h1>
      <p className="text-slate-600">{body ?? errorBody(k)}</p>
      <div className="flex flex-wrap justify-center gap-2 pt-2">
        {k === "auth" ? (
          <button className="btn-primary" onClick={async () => { await signOut(); nav("/login", { replace: true }); }}>
            {ui("signInAgain")}
          </button>
        ) : k !== "notFound" && k !== "forbidden" ? (
          <button className="btn-primary" onClick={retry}>{ui("retry")}</button>
        ) : null}
        {user && <Link to="/incidents" className="btn-ghost">{ui("goHome")}</Link>}
      </div>
    </section>
  );
}

/** A small inline message for a failed action (the page itself still works). */
export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800 print:hidden">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={ART.other} /></svg>
      <span>{children}</span>
    </p>
  );
}