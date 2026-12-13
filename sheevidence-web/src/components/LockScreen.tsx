import { useState, type FormEvent } from "react";
import { useT } from "../lib/i18n";
import { useSafety } from "../lib/safety";
import { quickExit } from "./QuickExit";

// Deliberately plain: looks like a generic notes app until unlocked.
export default function LockScreen() {
  const { t } = useT();
  const { unlock } = useSafety();
  const [pin, setPin] = useState("");
  const [wrong, setWrong] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const ok = await unlock(pin);
    setWrong(!ok);
    setPin("");
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-50 p-4">
      <form onSubmit={submit} className="card w-full max-w-xs space-y-4 text-center">
        <h1 className="text-lg font-semibold text-slate-800">Notes</h1>
        <label className="label" htmlFor="pin">{t("enterPin")}</label>
        <input
          id="pin"
          className="input text-center tracking-[0.5em]"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          value={pin}
          onChange={(e) => setPin(e.target.value)}
        />
        {wrong && <p role="alert" className="text-sm text-red-700">{t("wrongPin")}</p>}
        <button className="btn-primary w-full" disabled={!pin}>{t("unlock")}</button>
        <button type="button" className="text-xs text-slate-500 underline" onClick={quickExit}>
          {t("quickExit")}
        </button>
      </form>
    </div>
  );
}
