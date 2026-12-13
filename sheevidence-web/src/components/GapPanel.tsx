import { ErrorNote } from "./ErrorState";
import Icon from "./Icon";
import Loading from "./Loading";
import { useState } from "react";
import { api } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { useT, type Key } from "../lib/i18n";
import type { Gap, Incident } from "../lib/types";

// Asks optional questions about missing information. It never fills anything in itself.
export default function GapPanel({ incident, onUpdated }: { incident: Incident; onUpdated: (i: Incident) => void }) {
  const { t } = useT();
  const [gaps, setGaps] = useState<Gap[] | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function check() {
    setBusy(true);
    setErr(null);
    try {
      setGaps(await api.detectGaps(incident.id));
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function addAnswer(g: Gap) {
    const answer = answers[g.kind]?.trim();
    if (!answer) return;
    const question = t(`gap_${g.kind}` as Key) + (g.detail ? ` (${g.detail})` : "");
    try {
      const updated = await api.updateIncident(incident.id, {
        narrative: `${incident.narrative}\n\n${question}\n${answer}`.trim(),
      });
      onUpdated(updated);
      setGaps((gs) => gs?.filter((x) => x.kind !== g.kind) ?? null);
    } catch (e) {
      setErr(errorMessage(e));
    }
  }

  return (
    <section className="card space-y-3 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold">{t("gapTitle")}</h2>
          <p className="text-xs text-slate-500">{t("gapIntro")}</p>
        </div>
        <button className="btn-ghost" onClick={check} disabled={busy}>{busy ? t("loading") : <><Icon name="spark" /> {t("gapCheck")}</>}</button>
      </div>
      {busy && <Loading compact />}
      {err && <ErrorNote>{err}</ErrorNote>}
      {gaps?.length === 0 && <p className="text-sm text-emerald-800"><Icon name="check" /> {t("gapNone")}</p>}
      <ul className="space-y-3">
        {gaps?.map((g) => (
          <li key={g.kind} className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm">
            <p className="font-medium text-sky-950">
              {t(`gap_${g.kind}` as Key)} {g.detail && <span className="font-normal">({g.detail})</span>}
            </p>
            <textarea
              rows={2}
              className="input mt-2"
              placeholder={t("gapAnswerHint")}
              value={answers[g.kind] ?? ""}
              onChange={(e) => setAnswers({ ...answers, [g.kind]: e.target.value })}
            />
            <div className="mt-2 flex gap-2">
              <button className="btn-primary px-3 py-1.5" onClick={() => addAnswer(g)} disabled={!answers[g.kind]?.trim()}>
                {t("gapAdd")}
              </button>
              <button className="btn-ghost px-3 py-1.5" onClick={() => setGaps((gs) => gs?.filter((x) => x.kind !== g.kind) ?? null)}>
                {t("skip")}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
