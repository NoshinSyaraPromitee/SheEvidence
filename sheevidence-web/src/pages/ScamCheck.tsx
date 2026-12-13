import { ErrorNote } from "../components/ErrorState";
import Icon from "../components/Icon";
import Loading from "../components/Loading";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { useT, type Key } from "../lib/i18n";
import type { Incident, ScamFinding } from "../lib/types";

export default function ScamCheck() {
  const { t } = useT();
  const [text, setText] = useState("");
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [findings, setFindings] = useState<ScamFinding[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api.listIncidents().then(setIncidents).catch(() => setIncidents([]));
  }, []);

  async function loadFromRecord(id: string) {
    if (!id) return;
    try {
      const a = await api.getArtifacts(id);
      setText(a.ocr.map((o) => o.edited_text ?? o.text).join("\n\n") || "");
      if (a.ocr.length === 0) setErr(t("noExtractedText"));
    } catch (e) {
      setErr(errorMessage(e));
    }
  }

  async function run() {
    setBusy(true);
    setErr(null);
    try {
      setFindings(await api.explainScam(text));
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("scamCheck")}</h1>
      <section className="card space-y-3">
        {incidents.length > 0 && (
          <label className="block text-sm">
            <span className="label">{t("scamFromRecord")}</span>
            <select className="input" defaultValue="" onChange={(e) => loadFromRecord(e.target.value)}>
              <option value="">—</option>
              {incidents.map((i) => <option key={i.id} value={i.id}>{i.title}</option>)}
            </select>
          </label>
        )}
        <label className="block">
          <span className="label">{t("scamPaste")}</span>
          <textarea className="input" rows={8} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <button className="btn-primary" onClick={run} disabled={busy || !text.trim()}>
          {busy ? t("loading") : <><Icon name="spark" /> {t("scamExplain")}</>}
        </button>
      </section>
      {busy && <Loading />}
      {err && <ErrorNote>{err}</ErrorNote>}
      {findings?.length === 0 && <p className="card text-slate-600">{t("scamNone")}</p>}
      <ul className="space-y-3">
        {findings?.map((f) => (
          <li key={f.signal} className="card space-y-2">
            <h2 className="font-semibold"><Icon name="warn" /> {t(`sig_${f.signal}` as Key)}</h2>
            <p className="text-sm text-slate-700">{t(`sig_${f.signal}_why` as Key)}</p>
            <blockquote className="border-s-4 border-amber-300 ps-3 text-xs text-slate-600" dir="auto">“{f.quote}”</blockquote>
          </li>
        ))}
      </ul>
      <p className="w-fit rounded-xl bg-white px-3 py-1.5 text-xs text-slate-600 backdrop-blur-sm">{t("scamDisclaimer")}</p>
    </div>
  );
}
