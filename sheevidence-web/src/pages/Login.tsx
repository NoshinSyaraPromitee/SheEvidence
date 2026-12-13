import { useState, type FormEvent } from "react";
import { Navigate } from "react-router";
import { ErrorNote } from "../components/ErrorState";
import { Splash } from "../components/Loading";
import { useAuth } from "../lib/auth";
import { USE_MOCK } from "../lib/config";
import { errorMessage } from "../lib/errors";
import { useT } from "../lib/i18n";
import { useUi } from "../lib/uiText";

export default function Login() {
  const { t } = useT();
  const ui = useUi();
  const { user, signIn, signUp, signInDemo, requestPasswordReset, startDemo } = useAuth();
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [demoBusy, setDemoBusy] = useState(false);

  if (user) return <Navigate to="/incidents" replace />;

  async function demo() {
    setErr(null);
    setInfo(null);
    setDemoBusy(true);
    try {
      await startDemo();
    } catch (error) {
      setErr(errorMessage(error));
      setDemoBusy(false);
    }
  }

  function switchTo(m: "in" | "up" | "forgot") {
    setMode(m);
    setErr(null);
    setInfo(null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setInfo(null);
    if (USE_MOCK) {
      signInDemo(email.trim());
      return;
    }
    setBusy(true);
    try {
      if (mode === "forgot") {
        await requestPasswordReset(email.trim());
        setInfo(ui("linkSent"));
      } else if (mode === "in") {
        await signIn(email.trim(), password);
      } else {
        const { needsConfirm } = await signUp(email.trim(), password);
        if (needsConfirm) setInfo(t("checkEmail"));
      }
    } catch (error) {
      setErr(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto mt-8 max-w-sm space-y-4">
      {demoBusy && <Splash label={ui("demoStarting")} />}
      {mode !== "forgot" && (
        <div className="card space-y-3 text-center">
          <button type="button" className="btn-primary w-full py-3 text-base" onClick={demo} disabled={demoBusy}>
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 5.5v13l10.5-6.5z" /></svg>
            {ui("demoButton")}
          </button>
          <p className="text-sm text-slate-600">{ui("demoHint")}</p>
        </div>
      )}
      <div className="card space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-violet-800">{mode === "forgot" ? ui("forgotTitle") : t("appName")}</h1>
          {mode === "forgot" && <p className="mt-1 text-sm text-slate-600">{ui("forgotHint")}</p>}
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
              maxLength={254}
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          {mode !== "forgot" && (
            <div>
              <label className="label" htmlFor="password">{t("password")}</label>
              <input
                id="password"
                type="password"
                className="input"
                autoComplete={mode === "in" ? "current-password" : "new-password"}
                minLength={8}
                maxLength={128}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          )}
          {err && <ErrorNote>{err}</ErrorNote>}
          {info && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{info}</p>}
          <button className="btn-primary w-full" disabled={busy}>
            {busy ? t("loading") : mode === "forgot" ? ui("sendLink") : mode === "in" ? t("signIn") : t("signUp")}
          </button>
        </form>
        {!USE_MOCK && (
          <div className="flex flex-col items-center gap-2 text-sm">
            {mode === "in" && (
              <button type="button" className="text-violet-700 underline" onClick={() => switchTo("forgot")}>
                {ui("forgot")}
              </button>
            )}
            <button type="button" className="text-violet-700 underline" onClick={() => switchTo(mode === "in" ? "up" : "in")}>
              {mode === "in" ? t("noAccount") : mode === "up" ? t("haveAccount") : ui("backToSignIn")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}