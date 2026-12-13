import { ErrorNote, ErrorState } from "../components/ErrorState";
import Icon from "../components/Icon";
import Loading from "../components/Loading";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { useT, type Key } from "../lib/i18n";
import type { Incident, Pattern } from "../lib/types";

export default function Patterns() {
  const [loadErr, setLoadErr] = useState<unknown>(null);
  const { t } = useT();
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [patterns, setPatterns] = useState<Pattern[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api.listIncidents().then(setIncidents).catch(setLoadErr);
  }, []);

  async function run() {
    setBusy(true);
    try {
      setPatterns(await api.findPatterns());
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const title = (id: string) => incidents.find((i) => i.id === id)?.title ?? id.slice(0, 8);

  if (loadErr) return <ErrorState error={loadErr} />;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("patterns")}</h1>
      <p className="text-sm text-slate-600">{t("patternsIntro")}</p>
      <button className="btn-primary" onClick={run} disabled={busy || incidents.length < 2}>
        {busy ? t("loading") : <><Icon name="spark" /> {t("findPatterns")}</>}
      </button>
      {incidents.length < 2 && <p className="text-sm text-slate-500">{t("patternsNeedTwo")}</p>}
      {busy && <Loading />}
      {err && <ErrorNote>{err}</ErrorNote>}
      {patterns?.length === 0 && <p className="card text-slate-600">{t("noPatterns")}</p>}
      <ul className="grid gap-3 sm:grid-cols-2">
        {patterns?.map((p, i) => (
          <li key={i} className="card space-y-2">
            <h2 className="font-semibold">{t(`pat_${p.kind}` as Key)}</h2>
            <p className="text-sm text-slate-600">{t(`pat_${p.kind}_d` as Key).replace("{x}", p.detail)}</p>
            <ul className="flex flex-wrap gap-2 text-xs">
              {p.incident_ids.map((id) => (
                <li key={id}><Link to={`/incidents/${id}`} className="rounded-full bg-violet-100 px-2 py-0.5 text-violet-900">{title(id)}</Link></li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}
