import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useCalm } from "../lib/calm";
import Icon from "../components/Icon";
import Loading from "../components/Loading";
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { AiBadge } from "../components/Badges";
import { api } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { useT } from "../lib/i18n";
import type { EvidenceItem, OcrArtifact } from "../lib/types";
import { normalize } from "../lib/validate";

function Highlighted({ text, quote }: { text: string; quote: string }) {
  // Find the quote ignoring whitespace differences, then mark it.
  const target = normalize(quote);
  const lower = text.toLowerCase();
  let idx = lower.indexOf(quote.toLowerCase().trim());
  if (idx < 0) {
    const lines = text.split("\n");
    const hit = lines.find((l) => normalize(l).includes(target));
    idx = hit ? text.indexOf(hit) : -1;
    if (idx >= 0 && hit) quote = hit;
  }
  if (idx < 0) return <pre className="whitespace-pre-wrap text-sm">{text}</pre>;
  const end = idx + quote.trim().length;
  return (
    <pre className="whitespace-pre-wrap text-sm">
      {text.slice(0, idx)}
      <mark className="rounded bg-yellow-200 px-0.5">{text.slice(idx, end)}</mark>
      {text.slice(end)}
    </pre>
  );
}

function OcrCard({ ev, art, focusQuote }: { ev: EvidenceItem; art: OcrArtifact; focusQuote: string | null }) {
  const { t } = useT();
  const [url, setUrl] = useState<string | null>(null);
  const [text, setText] = useState(art.edited_text ?? art.text);
  const [status, setStatus] = useState(art.review_status);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let revoke: string | null = null;
    api.getEvidenceUrl(ev.id).then((u) => {
      setUrl(u);
      if (u.startsWith("blob:")) revoke = u;
    }).catch((e) => setErr(errorMessage(e)));
    return () => {
      if (revoke) URL.revokeObjectURL(revoke);
    };
  }, [ev.id]);

  async function approve() {
    setSaving(true);
    try {
      const a = await api.updateOcr(art.id, text, "approved");
      setStatus(a.review_status);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section id={`ev-${ev.id}`} className="card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold break-all" dir="auto">{ev.original_filename}</h2>
        <AiBadge status={status} />
      </div>
      {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
      <div className="grid gap-4 md:grid-cols-2">
        <figure className="space-y-1">
          <figcaption className="text-xs font-medium text-slate-500">{t("original")}</figcaption>
          <div className="flex min-h-64 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
            {!url ? (
              <span className="text-sm text-slate-500">{t("loading")}</span>
            ) : ev.mime.startsWith("image/") ? (
              <img src={url} alt={ev.original_filename} className="max-h-[28rem] object-contain" />
            ) : (
              <iframe src={url} title={ev.original_filename} className="h-[28rem] w-full" />
            )}
          </div>
        </figure>
        <div className="space-y-2">
          <label className="label" htmlFor={`txt-${art.id}`}>{t("extractedText")}</label>
          <textarea
            id={`txt-${art.id}`}
            rows={12}
            className="input font-mono"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setStatus("needs_review");
            }}
          />
          <p className="text-xs text-slate-500">{art.model_version}</p>
          <button className="btn-primary" onClick={approve} disabled={saving || status === "approved"}>
            {status === "approved" ? <><Icon name="check" /> {t("approved")}</> : t("approve")}
          </button>
        </div>
      </div>
      {focusQuote && (
        <div className="rounded-lg border border-yellow-300 bg-yellow-50 p-3">
          <p className="mb-2 text-xs font-medium text-yellow-900">{t("quotedSource")}</p>
          <Highlighted text={text} quote={focusQuote} />
        </div>
      )}
    </section>
  );
}

export default function OcrReview() {
  useCalm(0.62);
  const { id = "" } = useParams();
  const [params] = useSearchParams();
  const focusEv = params.get("ev");
  const focusQuote = params.get("q");
  const { t } = useT();
  const [data, setData] = useState<{ ev: EvidenceItem[]; ocr: OcrArtifact[] } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.listEvidence(id), api.getArtifacts(id)])
      .then(([ev, a]) => setData({ ev, ocr: a.ocr }))
      .catch((e) => setErr(errorMessage(e)));
  }, [id]);

  useEffect(() => {
    if (data && focusEv) document.getElementById(`ev-${focusEv}`)?.scrollIntoView({ behavior: "smooth" });
  }, [data, focusEv]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to={`/incidents/${id}`} className="text-sm text-violet-700 underline"><span className="flip-rtl"><Icon name="left" /></span> {t("back")}</Link>
        <Link to={`/incidents/${id}/timeline`} className="btn-primary">{t("timeline")} <span className="flip-rtl"><Icon name="right" /></span></Link>
      </div>
      <h1 className="text-2xl font-bold">{t("ocrReview")}</h1>
      {err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{err}</p>}
      {!data && !err && <Loading />}
      {data?.ocr.length === 0 && <p className="card text-slate-600">{t("noTimeline")}</p>}
      {data?.ocr.map((art) => {
        const ev = data.ev.find((e) => e.id === art.evidence_id);
        return ev ? (
          <OcrCard key={art.id} ev={ev} art={art} focusQuote={focusEv === ev.id ? focusQuote : null} />
        ) : null;
      })}
    </div>
  );
}