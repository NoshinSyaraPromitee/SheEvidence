import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { ErrorNote } from "../components/ErrorState";
import Loading from "../components/Loading";
import { useAuth } from "../lib/auth";
import { START_URL_PARAMS } from "../lib/supabase";
import { errorMessage } from "../lib/errors";
import { useT } from "../lib/i18n";
import { useUi } from "../lib/uiText";

// Opened from the reset email. Supabase checks the link (it expires after 30 minutes and works once),
// then signs the person in so they can choose a new password.
export default function ResetPassword() {
  const { t } = useT();
  const ui = useUi();
  const nav = useNavigate();
  const { user, ready, updatePassword } = useAuth();
  const [expired] = useState(() => /error_code=|error=access_denied/.test(START_URL_PARAMS + window.location.hash));
  const [waited, setWaited] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setWaited(true), 6000);
    return () => clearTimeout(id);
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await updatePassword(password);
      setDone(true);
      setTimeout(() => nav("/incidents", { replace: true }), 1500);
    } catch (error) {
      setErr(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  const linkBad = expired || (ready && !user && waited);
  return (
    <div className="mx-auto mt-8 max-w-sm">
      <div className="card space-y-5">
        <h1 className="text-2xl font-bold text-violet-800">{ui("forgotTitle")}</h1>
        {linkBad ? (
          <>
            <ErrorNote>{ui("linkExpired")}</ErrorNote>
            <Link to="/login" className="btn-primary w-full">{ui("backToSignIn")}</Link>
          </>
        ) : !user ? (
          <>
            <p className="text-sm text-slate-600">{ui("linkChecking")}</p>
            <Loading />
          </>
        ) : done ? (
          <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{ui("passwordSaved")}</p>
        ) : (
          <form onSubmit={save} className="space-y-4">
            <div>
              <label className="label" htmlFor="new-password">{ui("newPassword")}</label>
              <input id="new-password" type="password" className="input" autoComplete="new-password"
                minLength={8} maxLength={128} required value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            {err && <ErrorNote>{err}</ErrorNote>}
            <button className="btn-primary w-full" disabled={busy}>{busy ? t("loading") : ui("savePassword")}</button>
          </form>
        )}
      </div>
    </div>
  );
}