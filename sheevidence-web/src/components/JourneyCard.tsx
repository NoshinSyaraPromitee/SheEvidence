import { Check } from "lucide-react";
import Icon from "./Icon";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { useT, type Key } from "../lib/i18n";
import { useSafety } from "../lib/safety";
import { JOURNEY_STAGES, type CaseJourney, type JourneyStage } from "../lib/types";

export default function JourneyCard({ incidentId }: { incidentId: string }) {
  const { t } = useT();
  const { settings, update } = useSafety();
  const [j, setJ] = useState<CaseJourney | null>(null);
  const [stage, setStage] = useState<JourneyStage>("prepared");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    api.getJourney(incidentId).then(setJ).catch((e) => setMsg(errorMessage(e)));
  }, [incidentId]);

  async function save(next: CaseJourney) {
    try {
      setJ(await api.saveJourney(next));
      setMsg(t("saved"));
    } catch (e) {
      setMsg(errorMessage(e));
    }
  }

  async function enableReminders() {
    if ("Notification" in window && Notification.permission === "default") await Notification.requestPermission();
    update({ reminders: true });
  }

  if (!j) return null;
  const done = new Set(j.steps.map((s) => s.stage));

  return (
    <section className="card space-y-4">
      <div>
        <h2 className="font-semibold">{t("journey")}</h2>
        <p className="text-xs text-slate-500">{t("journeyIntro")}</p>
      </div>

      <ol className="flex flex-wrap gap-2 text-xs">
        {JOURNEY_STAGES.map((s) => (
          <li key={s} className={`rounded-full px-3 py-1 ${done.has(s) ? "bg-violet-700 text-white" : "bg-slate-100 text-slate-600"}`}>
            {done.has(s) ? <Icon name="check" /> : null}{t(`stage_${s}` as Key)}
          </li>
        ))}
      </ol>

      {j.steps.length > 0 && (
        <ul className="space-y-1 border-s-2 border-violet-200 ps-4 text-sm">
          {j.steps.map((s, i) => (
            <li key={i}>
              <span className="text-slate-500">{new Date(s.at).toLocaleDateString()}</span> · {t(`stage_${s.stage}` as Key)}
              {s.note && <span className="text-slate-600"> — <bdi>{s.note}</bdi></span>}
            </li>
          ))}
        </ul>
      )}

      <div className="grid gap-2 sm:grid-cols-[12rem_1fr_auto]">
        <select className="input" value={stage} onChange={(e) => setStage(e.target.value as JourneyStage)}>
          {JOURNEY_STAGES.map((s) => <option key={s} value={s}>{t(`stage_${s}` as Key)}</option>)}
        </select>
        <input className="input" placeholder={t("stepNote")} value={note} onChange={(e) => setNote(e.target.value)} />
        <button
          className="btn-primary"
          onClick={() => {
            save({ ...j, steps: [...j.steps, { stage, note: note.trim(), at: new Date().toISOString() }] });
            setNote("");
          }}
        >
          {t("addStep")}
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm">
          <span className="label">{t("submittedTo")}</span>
          <input className="input" value={j.submitted_to} onChange={(e) => setJ({ ...j, submitted_to: e.target.value })} />
        </label>
        <label className="text-sm">
          <span className="label">{t("referenceNo")}</span>
          <input className="input" value={j.reference_no} onChange={(e) => setJ({ ...j, reference_no: e.target.value })} />
        </label>
        <label className="text-sm">
          <span className="label">{t("followUpOn")}</span>
          <input type="date" className="input" value={j.follow_up_on ?? ""} onChange={(e) => setJ({ ...j, follow_up_on: e.target.value || null })} />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-ghost" onClick={() => save(j)}>{t("save")}</button>
        {!settings.reminders && j.follow_up_on && (
          <button className="text-sm text-violet-700 underline" onClick={enableReminders}>{t("enableReminders")}</button>
        )}
        {msg && <span className="text-sm text-slate-600">{msg}</span>}
      </div>
      <p className="text-xs text-slate-500">{t("reminderNote")}</p>
    </section>
  );
}
