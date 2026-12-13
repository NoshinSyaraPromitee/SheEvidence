import { ErrorNote, ErrorState } from "../components/ErrorState";
import { useCalm } from "../lib/calm";
import Icon from "../components/Icon";
import Loading from "../components/Loading";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { AiBadge, PrecisionBadge } from "../components/Badges";
import { api } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { useT } from "../lib/i18n";
import type { DatePrecision, EvidenceItem, ReviewStatus, TimelineArtifact, TimelineEvent } from "../lib/types";

export default function Timeline() {
  const [loadErr, setLoadErr] = useState<unknown>(null);
  const { id = "" } = useParams();
  const { t } = useT();
  const [tl, setTl] = useState<TimelineArtifact | null>(null);
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [summary, setSummary] = useState("");
  const [summaryStatus, setSummaryStatus] = useState<ReviewStatus>("needs_review");
  const [evidence, setEvidence] = useState<EvidenceItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const kept = events.filter((e) => e.review_status !== "removed");
  useCalm(0.66 + 0.16 * (kept.length ? kept.filter((e) => e.review_status === "approved").length / kept.length : 0));

  useEffect(() => {
    Promise.all([api.getArtifacts(id), api.listEvidence(id)])
      .then(([a, ev]) => {
        setTl(a.timeline);
        setEvents(a.timeline?.events ?? []);
        setSummary(a.timeline?.summary ?? "");
        setSummaryStatus(a.timeline?.summary_status ?? "needs_review");
        setEvidence(ev);
      })
      .catch(setLoadErr)
      .finally(() => setLoaded(true));
  }, [id]);

  const patch = (eid: string, p: Partial<TimelineEvent>) => {
    setSavedAt(null);
    setEvents((es) => es.map((e) => (e.id === eid ? { ...e, ...p } : e)));
  };

  const sorted = [...events].sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"));
  const fileName = (evId: string) => evidence.find((e) => e.id === evId)?.original_filename ?? evId;

  async function save() {
    if (!tl) return;
    setSaving(true);
    try {
      const updated = await api.updateTimeline(tl.id, events, summary, summaryStatus);
      setTl(updated);
      setSavedAt(new Date().toLocaleTimeString());
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  if (loadErr) return <ErrorState error={loadErr} />;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to={`/incidents/${id}/ocr`} className="text-sm text-violet-700 underline"><span className="flip-rtl"><Icon name="left" /></span> {t("ocrReview")}</Link>
        <Link to={`/incidents/${id}/report`} className="btn-primary">{t("report")} <span className="flip-rtl"><Icon name="right" /></span></Link>
      </div>
      <h1 className="text-2xl font-bold">{t("timeline")}</h1>
      {err && <ErrorNote>{err}</ErrorNote>}
      {!loaded && <Loading />}
      {loaded && !tl && <p className="card text-slate-600">{t("noTimeline")}</p>}

      {tl && tl.rejected_count > 0 && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <Icon name="warn" /> {tl.rejected_count} {t("rejectedEvents")}
        </p>
      )}

      {tl && (
        <>
          <ol className="relative space-y-3 border-s-2 border-violet-200 ps-5">
            {sorted.map((e) => {
              const removed = e.review_status === "removed";
              return (
                <li key={e.id} className={`card relative space-y-3 ${removed ? "opacity-50" : ""}`}>
                  <span className="absolute top-6 -start-[31px] h-4 w-4 rounded-full border-2 border-white bg-violet-600" aria-hidden />
                  <div className="flex flex-wrap items-center gap-2">
                    <PrecisionBadge p={e.precision} />
                    <AiBadge status={e.review_status === "approved" ? "approved" : "needs_review"} />
                    <Link
                      className="ms-auto text-xs text-violet-700 underline"
                      to={`/incidents/${id}/ocr?ev=${e.source_evidence_id}&q=${encodeURIComponent(e.quoted_span)}`}
                    >
                      {t("source")}: {fileName(e.source_evidence_id)}
                    </Link>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-[12rem_10rem_1fr]">
                    <div>
                      <label className="label text-xs" htmlFor={`d-${e.id}`}>{t("eventDate")}</label>
                      <input id={`d-${e.id}`} className="input" value={e.date ?? ""} disabled={removed}
                        onChange={(x) => patch(e.id, { date: x.target.value || null, review_status: "needs_review" })} />
                    </div>
                    <div>
                      <label className="label text-xs" htmlFor={`p-${e.id}`}>{t("precision")}</label>
                      <select id={`p-${e.id}`} className="input" value={e.precision} disabled={removed}
                        onChange={(x) => patch(e.id, { precision: x.target.value as DatePrecision, review_status: "needs_review" })}>
                        <option value="exact">{t("prec_exact")}</option>
                        <option value="approximate">{t("prec_approximate")}</option>
                        <option value="unknown">{t("prec_unknown")}</option>
                      </select>
                    </div>
                    <div>
                      <label className="label text-xs" htmlFor={`e-${e.id}`}>{t("eventText")}</label>
                      <textarea id={`e-${e.id}`} rows={2} className="input resize-y [field-sizing:content]" value={e.event} disabled={removed}
                        onChange={(x) => patch(e.id, { event: x.target.value, review_status: "needs_review" })} />
                    </div>
                  </div>
                  <blockquote className="border-s-4 border-slate-300 ps-3 text-xs text-slate-600" dir="auto">“{e.quoted_span}”</blockquote>
                  <div className="flex gap-2">
                    {!removed && e.review_status !== "approved" && (
                      <button className="btn-primary px-3 py-1.5" onClick={() => patch(e.id, { review_status: "approved" })}>
                        {t("approve")}
                      </button>
                    )}
                    {removed ? (
                      <button className="btn-ghost px-3 py-1.5" onClick={() => patch(e.id, { review_status: "needs_review" })}>
                        {t("restore")}
                      </button>
                    ) : (
                      <button className="btn-ghost px-3 py-1.5" onClick={() => patch(e.id, { review_status: "removed" })}>
                        {t("remove")}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>

          <div className="flex justify-end">
            <button
              className="btn-ghost"
              onClick={() =>
                setEvents((es) => es.map((e) => (e.review_status === "needs_review" ? { ...e, review_status: "approved" } : e)))
              }
            >
              {t("approveAll")}
            </button>
          </div>

          <section className="card space-y-2">
            <div className="flex items-center justify-between">
              <label className="label" htmlFor="summary">{t("summary")}</label>
              <AiBadge status={summaryStatus} />
            </div>
            <textarea id="summary" rows={4} className="input" value={summary}
              onChange={(x) => {
                setSummary(x.target.value);
                setSummaryStatus("needs_review");
              }} />
            <p className="text-xs text-slate-500">{t("summaryHint")}</p>
            <button className="btn-ghost" onClick={() => setSummaryStatus("approved")} disabled={summaryStatus === "approved"}>
              {summaryStatus === "approved" ? <><Icon name="check" /> {t("approved")}</> : t("approve")}
            </button>
          </section>

          <div className="sticky bottom-20 flex items-center justify-end gap-3 sm:bottom-4">
            {savedAt && <span className="text-sm text-emerald-700"><Icon name="check" /> {t("saved")} {savedAt}</span>}
            <button className="btn-primary shadow-lg" onClick={save} disabled={saving}>
              {saving ? t("saving") : t("saveChanges")}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
