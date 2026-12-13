import { ErrorNote, ErrorState } from "../components/ErrorState";
import { useCalm } from "../lib/calm";
import Icon from "../components/Icon";
import Loading from "../components/Loading";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { HashMatch } from "../components/Badges";
import VerifyTool from "../components/VerifyTool";
import { api } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { formatBytes } from "../lib/hash";
import { useT, type Key } from "../lib/i18n";
import type { CustodyEvent, EvidenceItem } from "../lib/types";

export default function Passport() {
  const [loadErr, setLoadErr] = useState<unknown>(null);
  useCalm(0.9);
  const { id = "" } = useParams();
  const { t } = useT();
  const [ev, setEv] = useState<EvidenceItem[] | null>(null);
  const [log, setLog] = useState<CustodyEvent[]>([]);
  const [err, setErr] = useState<string | null>(null);

  const load = () =>
    Promise.all([api.listEvidence(id), api.listCustody(id)])
      .then(([e, c]) => {
        setEv(e);
        setLog(c);
      })
      .catch(setLoadErr);

  useEffect(() => {
    load();
  }, [id]);

  async function downloadManifest() {
    try {
      const m = await api.getManifest(id);
      const url = URL.createObjectURL(new Blob([JSON.stringify(m, null, 2)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `integrity-manifest-${m.incident_ref}.json`;
      a.click();
      URL.revokeObjectURL(url);
      load(); // shows the new "manifest exported" entry
    } catch (e) {
      setErr(errorMessage(e));
    }
  }

  if (loadErr) return <ErrorState error={loadErr} />;
  if (!ev) return <Loading />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to={`/incidents/${id}`} className="text-sm text-violet-700 underline"><span className="flip-rtl"><Icon name="left" /></span> {t("back")}</Link>
        <button className="btn-primary" onClick={downloadManifest} disabled={ev.length === 0}><Icon name="download" /> {t("downloadManifest")}</button>
      </div>
      <h1 className="text-2xl font-bold">{t("passport")}</h1>
      <p className="text-sm text-slate-600">{t("passportIntro")}</p>
      {err && <ErrorNote>{err}</ErrorNote>}
      {ev.length === 0 && <p className="card text-slate-600">{t("noEvidence")}</p>}

      {ev.map((e) => (
        <section key={e.id} className="card space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2 className="font-semibold break-all" dir="auto">{e.original_filename}</h2>
            <HashMatch client={e.sha256_client} server={e.sha256_server} />
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm text-slate-600">
            <dt>{t("fileType")}</dt><dd>{e.mime}</dd>
            <dt>{t("fileSize")}</dt><dd>{formatBytes(e.size)}</dd>
            <dt>{t("uploadedAt")}</dt><dd>{new Date(e.uploaded_at).toLocaleString()}</dd>
            <dt>SHA-256</dt><dd className="font-mono text-xs break-all">{e.sha256_server ?? e.sha256_client}</dd>
          </dl>
          <div>
            <h3 className="mb-1 text-sm font-semibold">{t("history")}</h3>
            <ol className="space-y-1 border-s-2 border-violet-200 ps-4 text-sm">
              {log.filter((c) => c.evidence_id === e.id).map((c) => (
                <li key={c.id}>
                  <span className="text-slate-500">{new Date(c.at).toLocaleString()}</span> · {t(`act_${c.action}` as Key)}
                  {c.detail && <span className="text-slate-500"> ({c.detail})</span>}
                </li>
              ))}
            </ol>
          </div>
        </section>
      ))}

      {ev.length > 0 && (
        <section className="card space-y-2">
          <h2 className="font-semibold">{t("verifyTitle")}</h2>
          <VerifyTool known={ev.map((e) => ({ name: e.original_filename, sha256: e.sha256_server ?? e.sha256_client, uploaded_at: e.uploaded_at }))} />
          <p className="text-xs text-slate-500">
            {t("verifyRecipient")} <Link to="/verify" className="underline">/verify</Link>
          </p>
        </section>
      )}
    </div>
  );
}
