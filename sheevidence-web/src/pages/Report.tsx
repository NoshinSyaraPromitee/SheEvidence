import { ErrorNote, ErrorState } from "../components/ErrorState";
import { useCalm } from "../lib/calm";
import Icon from "../components/Icon";
import Loading from "../components/Loading";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import GapPanel from "../components/GapPanel";
import { api } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { formatBytes } from "../lib/hash";
import { useT } from "../lib/i18n";
import type { Artifacts, Country, EvidenceItem, Incident } from "../lib/types";

export default function Report() {
  const [loadErr, setLoadErr] = useState<unknown>(null);
  useCalm(1);
  const { id = "" } = useParams();
  const { t } = useT();
  const [inc, setInc] = useState<Incident | null>(null);
  const [ev, setEv] = useState<EvidenceItem[]>([]);
  const [art, setArt] = useState<Artifacts | null>(null);
  const [country, setCountry] = useState<Country>("BD");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api.getIncident(id), api.listEvidence(id), api.getArtifacts(id)])
      .then(([i, e, a]) => {
        setInc(i);
        setEv(e);
        setArt(a);
      })
      .catch(setLoadErr);
  }, [id]);

  const approved = (art?.timeline?.events ?? [])
    .filter((e) => e.review_status === "approved")
    .sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"));
  const summaryOk = art?.timeline?.summary_status === "approved" && art.timeline.summary.trim();
  const fileName = (evId: string) => ev.find((e) => e.id === evId)?.original_filename ?? evId;

  async function exportPdf() {
    setBusy(true);
    setErr(null);
    try {
      const blob = await api.exportReport(id, country);
      if (!blob) {
        window.print(); // mock mode: browser "Save as PDF" keeps Bangla text intact
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `record-${new Date().toISOString().slice(0, 10)}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (loadErr) return <ErrorState error={loadErr} />;
  if (!inc || !art) return <Loading />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <Link to={`/incidents/${id}/timeline`} className="text-sm text-violet-700 underline"><span className="flip-rtl"><Icon name="left" /></span> {t("timeline")}</Link>
        <label className="ms-auto flex items-center gap-2 text-sm">
          {t("jurisdiction")}
          <select className="input w-auto" value={country} onChange={(e) => setCountry(e.target.value as Country)}>
            <option value="BD">Bangladesh</option>
            <option value="PK">Pakistan</option>
          </select>
        </label>
        <button className="btn-primary" onClick={exportPdf} disabled={busy}><Icon name="download" /> {t("exportPdf")}</button>
      </div>
      {busy && <Loading compact />}
      <p className="text-sm text-slate-600 print:hidden">{t("onlyApproved")}</p>
      <GapPanel incident={inc} onUpdated={setInc} />
      {err && <ErrorNote>{err}</ErrorNote>}
      {approved.length === 0 && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 print:hidden">
          {t("nothingApproved")}
        </p>
      )}

      <article className="card space-y-6 print:border-0 print:p-0 print:shadow-none">
        <header className="border-b border-slate-200 pb-4">
          <p className="text-xs font-semibold tracking-wide text-violet-700 uppercase">{t("confidential")}</p>
          <h1 className="mt-1 text-2xl font-bold">{t("reportTitle")}: <bdi>{inc.title}</bdi></h1>
          <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
            <div><dt className="text-slate-500">Ref</dt><dd className="font-mono text-xs">{inc.id.slice(0, 8)}</dd></div>
            <div><dt className="text-slate-500">{t("category")}</dt><dd>{t(`cat_${inc.category}`)}</dd></div>
            <div><dt className="text-slate-500">{t("jurisdiction")}</dt><dd>{country === "BD" ? "Bangladesh" : "Pakistan"}</dd></div>
            <div><dt className="text-slate-500">{t("preparedOn")}</dt><dd>{new Date().toLocaleDateString()}</dd></div>
          </dl>
        </header>

        <section>
          <h2 className="mb-2 font-semibold">{t("userAccount")}</h2>
          <p className="whitespace-pre-wrap text-sm">{inc.narrative || "—"}</p>
          <p className="mt-2 text-xs text-slate-500">
            {t("occurredAt")} <bdi>{inc.occurred_at ?? "—"}</bdi> ({t(`prec_${inc.date_precision}`)})
          </p>
        </section>

        {summaryOk && (
          <section>
            <h2 className="mb-2 font-semibold">{t("summary")} <span className="text-xs font-normal text-slate-500">(AI-assisted, user-reviewed)</span></h2>
            <p className="text-sm" dir="auto">{art.timeline!.summary}</p>
          </section>
        )}

        <section>
          <h2 className="mb-2 font-semibold">{t("chronology")} <span className="text-xs font-normal text-slate-500">(AI-assisted, user-reviewed)</span></h2>
          {approved.length === 0 ? (
            <p className="text-sm text-slate-500">—</p>
          ) : (
            <div className="-mx-1 overflow-x-auto px-1"><table className="w-full min-w-[34rem] text-start text-sm">
              <thead className="border-b border-slate-300 text-xs text-slate-500">
                <tr><th className="py-1 pe-2">#</th><th className="pe-2">{t("eventDate")}</th><th className="pe-2">{t("eventText")}</th><th>{t("source")}</th></tr>
              </thead>
              <tbody>
                {approved.map((e, i) => (
                  <tr key={e.id} className="border-b border-slate-100 align-top">
                    <td className="py-1.5 pe-2">{i + 1}</td>
                    <td className="pe-2 whitespace-nowrap"><bdi>{e.date ?? "—"}</bdi> <span className="text-xs text-slate-500">({t(`prec_${e.precision}`)})</span></td>
                    <td className="pe-2" dir="auto">{e.event}</td>
                    <td className="text-xs break-all">{fileName(e.source_evidence_id)}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          )}
        </section>

        <section>
          <h2 className="mb-2 font-semibold">{t("evidenceIndex")}</h2>
          <div className="-mx-1 overflow-x-auto px-1"><table className="w-full min-w-[34rem] text-start text-xs">
            <thead className="border-b border-slate-300 text-slate-500">
              <tr><th className="py-1 pe-2">#</th><th className="pe-2">File</th><th className="pe-2">{t("uploadedAt")}</th><th className="pe-2">{t("fileSize")}</th><th>SHA-256</th></tr>
            </thead>
            <tbody>
              {ev.map((e, i) => (
                <tr key={e.id} className="border-b border-slate-100 align-top">
                  <td className="py-1.5 pe-2">{i + 1}</td>
                  <td className="pe-2 break-all" dir="auto">{e.original_filename}</td>
                  <td className="pe-2 whitespace-nowrap"><bdi>{new Date(e.uploaded_at).toLocaleString()}</bdi></td>
                  <td className="pe-2 whitespace-nowrap">{formatBytes(e.size)}</td>
                  <td className="font-mono break-all">{e.sha256_server ?? e.sha256_client}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </section>

        <p className="text-xs text-slate-600">
          {t("manifestInReport")}{" "}
          <Link to={`/incidents/${id}/passport`} className="underline print:no-underline">{t("passport")}</Link>
        </p>

        <section className="rounded-lg bg-slate-50 p-4 text-xs text-slate-600 print:bg-white print:p-0">
          <h2 className="mb-1 font-semibold text-slate-800">{t("reviewNote")}</h2>
          <p>{t("reviewNoteText")}</p>
        </section>
      </article>
    </div>
  );
}
