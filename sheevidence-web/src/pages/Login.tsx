import { useState, type FormEvent } from "react";
import { Navigate } from "react-router";
import { useAuth } from "../lib/auth";
import { USE_MOCK } from "../lib/config";
import { errorMessage } from "../lib/errors";
import { useT } from "../lib/i18n";

export default function Login() {
  const { t } = useT();
  const { user, signIn, signUp, signInDemo } = useAuth();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  if (user) return <Navigate to="/incidents" replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (USE_MOCK) {
      signInDemo(email.trim());
      return;
    }
    setBusy(true);
    try {
      if (mode === "in") await signIn(email.trim(), password);
      else {
        const { needsConfirm } = await signUp(email.trim(), password);
        if (needsConfirm) setMsg(t("checkEmail"));
      }
    } catch (err) {
      setMsg(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto mt-8 max-w-sm">
      <div className="card space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-violet-800">{t("appName")}</h1>
          <p className="mt-1 text-sm text-slate-600">{t("tagline")}</p>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label" htmlFor="email">{t("email")}</label>
            <input
              id="email"
              type="email"
              className="input"
              autoComplete="email"
              required={!USE_MOCK}
              placeholder={USE_MOCK ? "demo@example.com" : ""}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          {!USE_MOCK && (
            <div>
              <label className="label" htmlFor="password">{t("password")}</label>
              <input
                id="password"
                type="password"
                className="input"
                autoComplete={mode === "in" ? "current-password" : "new-password"}
                minLength={8}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          )}
          {msg && <p role="alert" className="rounded-lg bg-slate-100 p-3 text-sm">{msg}</p>}
          <button className="btn-primary w-full" disabled={busy}>
            {USE_MOCK ? t("continueDemo") : mode === "in" ? t("signIn") : t("signUp")}
          </button>
        </form>
        {!USE_MOCK && (
          <button
            type="button"
            className="w-full text-sm text-violet-700 underline"
            onClick={() => setMode(mode === "in" ? "up" : "in")}
          >
            {mode === "in" ? t("noAccount") : t("haveAccount")}
          </button>
        )}
      </div>
    </div>
  );
}