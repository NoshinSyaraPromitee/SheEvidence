import { ErrorNote, ErrorState } from "../components/ErrorState";
import { useCalm } from "../lib/calm";
import Icon from "../components/Icon";
import Loading, { Splash } from "../components/Loading";
import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { HashMatch, PrecisionBadge } from "../components/Badges";
import ConsentDialog from "../components/ConsentDialog";
import JourneyCard from "../components/JourneyCard";
import WitnessPanel from "../components/WitnessPanel";
import { api } from "../lib/api";
import { ALLOWED_MIME, MAX_FILE_BYTES } from "../lib/config";
import { errorMessage } from "../lib/errors";
import { formatBytes, sha256File, shortHash } from "../lib/hash";
import { useT } from "../lib/i18n";
import type { EvidenceItem, Incident } from "../lib/types";

interface Pending {
  name: string;
  state: "hashing" | "uploading" | "error";
  msg?: string;
}

export default function IncidentDetail() {
  const [loadErr, setLoadErr] = useState<unknown>(null);
  const { id = "" } = useParams();
  const { t } = useT();
  const nav = useNavigate();
  const fileInput = useRef<HTMLInputElement>(null);

  const [inc, setInc] = useState<Incident | null>(null);
  const [evidence, setEvidence] = useState<EvidenceItem[]>([]);
  const [pending, setPending] = useState<Pending[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  useCalm(0.35 + Math.min(evidence.length, 3) * 0.07);

  const load = useCallback(async () => {
    try {
      const [i, ev] = await Promise.all([api.getIncident(id), api.listEvidence(id)]);
      setInc(i);
      setEvidence(ev);
    } catch (e) {
      setLoadErr(e);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleFiles(files: FileList | File[]) {
    for (const file of Array.from(files)) {
      if (!ALLOWED_MIME.includes(file.type)) {
        setPending((p) => [...p, { name: file.name, state: "error", msg: t("badType") }]);
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        setPending((p) => [...p, { name: file.name, state: "error", msg: t("tooBig") }]);
        continue;
      }
      setPending((p) => [...p, { name: file.name, state: "hashing" }]);
      try {
        const hash = await sha256File(file);
        setPending((p) => p.map((x) => (x.name === file.name ? { ...x, state: "uploading" } : x)));
        const item = await api.uploadEvidence(id, file, hash);
        setEvidence((ev) => (ev.some((e) => e.id === item.id) ? ev : [...ev, item]));
        setPending((p) => p.filter((x) => x.name !== file.name));
      } catch (e) {
        setPending((p) =>
          p.map((x) => (x.name === file.name ? { ...x, state: "error", msg: errorMessage(e) } : x)),
        );
      }
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDrag(false);
    if (e.dataTransfer.files.length) handleFiles(e.dataTransfer.files);
  }

  async function openOriginal(evId: string) {
    try {
      const url = await api.getEvidenceUrl(evId);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (e) {
      setErr(errorMessage(e));
    }
  }

  async function startOrganize() {
    if (evidence.length === 0) {
      setErr(t("noEvidence"));
      return;
    }
    if (await api.hasConsent("ai_processing")) runProcess();
    else setConsentOpen(true);
  }

  async function runProcess() {
    setProcessing(true);
    setErr(null);
    try {
      await api.processIncident(id); // http mode polls the background OCR jobs inside
      nav(`/incidents/${id}/ocr`);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setProcessing(false);
    }
  }

  async function doDelete() {
    try {
      await api.deleteIncident(id);
      nav("/incidents", { replace: true });
    } catch (e) {
      setErr(errorMessage(e));
    }
  }

  if (loadErr) return <ErrorState error={loadErr} />;
  if (!inc) return <Loading />;

  return (
    <div className="space-y-6">
      <Link to="/incidents" className="text-sm text-violet-700 underline"><span className="flip-rtl"><Icon name="left" /></span> {t("back")}</Link>

      <section className="card">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold" dir="auto">{inc.title}</h1>
            <div className="mt-1 flex items-center gap-2 text-sm text-slate-600">
              <span>{t(`cat_${inc.category}`)}</span>
              <span>·</span>
              <bdi>{inc.occurred_at ?? "—"}</bdi>
              <PrecisionBadge p={inc.date_precision} />
            </div>
          </div>
          <nav className="flex flex-wrap gap-2" aria-label="Steps">
            <Link className="btn-ghost" to={`/incidents/${id}/ocr`}>{t("ocrReview")}</Link>
            <Link className="btn-ghost" to={`/incidents/${id}/timeline`}>{t("timeline")}</Link>
            <Link className="btn-ghost" to={`/incidents/${id}/report`}>{t("report")}</Link>
            <Link className="btn-ghost" to={`/incidents/${id}/passport`}>{t("passport")}</Link>
            <Link className="btn-ghost" to={`/incidents/${id}/graph`}>{t("graph")}</Link>
            <Link className="btn-ghost" to={`/incidents/${id}/share`}>{t("trustedCircle")}</Link>
          </nav>
        </div>
        {inc.narrative && <p className="mt-4 whitespace-pre-wrap text-slate-800" dir="auto">{inc.narrative}</p>}
        {(inc.involved_accounts ?? []).length > 0 && (
          <p className="mt-2 text-xs text-slate-500">{t("accountsInvolved")}: <bdi>{inc.involved_accounts.join(", ")}</bdi></p>
        )}
      </section>

      {err && <ErrorNote>{err}</ErrorNote>}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{t("evidence")}</h2>
        <div
          role="button"
          tabIndex={0}
          onClick={() => fileInput.current?.click()}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && fileInput.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={onDrop}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition ${
            drag ? "border-violet-600 bg-violet-50" : "border-slate-300 bg-white hover:border-violet-400"
          }`}
        >
          <p className="font-medium">{t("dropHere")}</p>
          <p className="mt-1 text-xs text-slate-500">{t("dropHint")}</p>
          <input
            ref={fileInput}
            type="file"
            multiple
            accept={ALLOWED_MIME.join(",")}
            className="hidden"
            onChange={(e) => {
              if (e.target.files) handleFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </div>

        {pending.map((p) => (
          <div key={p.name} className="rounded-lg border border-slate-200 bg-white p-3 text-sm">
            <span className="font-medium">{p.name}</span> —{" "}
            {p.state === "hashing" && t("hashing")}
            {p.state === "uploading" && t("uploading")}
            {p.state === "error" && <span className="text-red-700">{p.msg}</span>}
          </div>
        ))}

        <ul className="grid gap-3 md:grid-cols-2">
          {evidence.map((e) => (
            <li key={e.id} className="card space-y-2 text-sm">
              <div className="flex items-start justify-between gap-2">
                <span className="font-semibold break-all"><bdi>{e.original_filename}</bdi></span>
                <HashMatch client={e.sha256_client} server={e.sha256_server} />
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-slate-600">
                <dt>{t("fileType")}</dt><dd>{e.mime}</dd>
                <dt>{t("fileSize")}</dt><dd>{formatBytes(e.size)}</dd>
                <dt>{t("uploadedAt")}</dt><dd>{new Date(e.uploaded_at).toLocaleString()}</dd>
                <dt>{t("hashBrowser")}</dt><dd className="font-mono text-xs" title={e.sha256_client}>{shortHash(e.sha256_client)}</dd>
                <dt>{t("hashServer")}</dt><dd className="font-mono text-xs" title={e.sha256_server ?? ""}>{shortHash(e.sha256_server)}</dd>
              </dl>
              <button className="text-violet-700 underline" onClick={() => openOriginal(e.id)}>
                {t("viewOriginal")}
              </button>
            </li>
          ))}
        </ul>
        {evidence.length > 0 && <p className="w-fit rounded-xl bg-white px-3 py-1.5 text-xs text-slate-600 backdrop-blur-sm">{t("hashNote")}</p>}
      </section>

      <section className="card flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">{t("organizeHint")}</p>
        <button className="btn-primary" onClick={startOrganize} disabled={processing || evidence.length === 0}>
          {processing ? t("organizing") : <><Icon name="spark" /> {t("organize")}</>}
        </button>
      </section>

      <JourneyCard incidentId={id} />
      <WitnessPanel incidentId={id} />

      <section className="border-t border-slate-200 pt-4">
        {!confirmDelete ? (
          <button className="text-sm text-red-700 underline" onClick={() => setConfirmDelete(true)}>
            {t("deleteIncident")}
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-3 rounded-lg bg-red-50 p-3">
            <span className="text-sm text-red-900">{t("deleteConfirm")}</span>
            <button className="btn-danger" onClick={doDelete}>{t("deleteYes")}</button>
            <button className="btn-ghost" onClick={() => setConfirmDelete(false)}>{t("cancel")}</button>
          </div>
        )}
      </section>

      {processing && <Splash label={t("organizing")} />}
      <ConsentDialog
        open={consentOpen}
        onClose={() => setConsentOpen(false)}
        onAgree={async () => {
          setConsentOpen(false);
          try {
            await api.recordConsent("ai_processing");
            runProcess();
          } catch (e) {
            setErr(errorMessage(e));
          }
        }}
      />
    </div>
  );
}
