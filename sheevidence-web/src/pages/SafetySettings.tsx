import { useState } from "react";
import { useT } from "../lib/i18n";
import { useSafety } from "../lib/safety";

function Toggle({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-start gap-3">
      <input type="checkbox" className="mt-1 h-4 w-4" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-xs text-slate-500">{hint}</span>
      </span>
    </label>
  );
}

export default function SafetySettings() {
  const { t } = useT();
  const { settings, update, setPin } = useSafety();
  const [pin, setPinValue] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  async function savePin() {
    if (!/^\d{4,8}$/.test(pin)) {
      setMsg(t("pinRule"));
      return;
    }
    await setPin(pin);
    setPinValue("");
    setMsg(t("pinSaved"));
  }

  async function reminders(on: boolean) {
    if (on && "Notification" in window && Notification.permission === "default") await Notification.requestPermission();
    update({ reminders: on });
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("safety")}</h1>
      <p className="text-sm text-slate-600">{t("safetyIntro")}</p>

      <section className="card space-y-4">
        <Toggle label={t("discreetMode")} hint={t("discreetModeHint")} checked={settings.discreet} onChange={(v) => update({ discreet: v })} />
        <Toggle label={t("showQuickExit")} hint={t("showQuickExitHint")} checked={settings.showQuickExit} onChange={(v) => update({ showQuickExit: v })} />
        <Toggle label={t("neutralReminders")} hint={t("neutralRemindersHint")} checked={settings.reminders} onChange={reminders} />
      </section>

      <section className="card space-y-4">
        <h2 className="font-semibold">{t("appLock")}</h2>
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-sm">
            <span className="label">{settings.pinHash ? t("changePin") : t("setPin")}</span>
            <input className="input w-40" type="password" inputMode="numeric" autoComplete="new-password" value={pin} onChange={(e) => setPinValue(e.target.value)} />
          </label>
          <button className="btn-primary" onClick={savePin}>{t("save")}</button>
          {msg && <span className="text-sm text-slate-600">{msg}</span>}
        </div>
        {settings.pinHash && (
          <>
            <Toggle label={t("lockEnabled")} hint={t("lockEnabledHint")} checked={settings.lockEnabled} onChange={(v) => update({ lockEnabled: v })} />
            <Toggle label={t("lockOnHide")} hint={t("lockOnHideHint")} checked={settings.lockOnHide} onChange={(v) => update({ lockOnHide: v })} />
            <label className="block text-sm">
              <span className="label">{t("idleLock")}</span>
              <select className="input w-40" value={settings.idleMinutes} onChange={(e) => update({ idleMinutes: Number(e.target.value) })}>
                {[1, 2, 5, 10, 30].map((m) => <option key={m} value={m}>{m} min</option>)}
              </select>
            </label>
          </>
        )}
        <p className="text-xs text-slate-500">{t("pinNote")}</p>
      </section>
    </div>
  );
}
