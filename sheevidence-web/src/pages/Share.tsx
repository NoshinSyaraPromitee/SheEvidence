import { ErrorNote, ErrorState } from "../components/ErrorState";
import Loading from "../components/Loading";
import { useCalm } from "../lib/calm";
import Icon from "../components/Icon";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import CopyLink from "../components/CopyLink";
import { api } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { useT } from "../lib/i18n";
import type { EvidenceItem, Share as ShareT } from "../lib/types";

export default function Share() {
  const [loadErr, setLoadErr] = useState<unknown>(null);
  useCalm(0.9);
  const { id = "" } = useParams();
  const { t } = useT();
  const [ev, setEv] = useState<EvidenceItem[]>([]);
  const [shares, setShares] = useState<ShareT[]>([]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [label, setLabel] = useState("");
  const [hours, setHours] = useState(24);
  const [err, setErr] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  const load = () =>
    Promise.all([api.listEvidence(id), api.listShares(id)])
      .then(([e, s]) => {
        setEv(e);
        setShares(s);
        setLoaded(true);
      })
      .catch(setLoadErr);

  useEffect(() => {
    load();
  }, [id]);

  async function create() {
    setErr(null);
    try {
      await api.createShare(id, [...picked], label, hours);
      setPicked(new Set());
      setLabel("");
      load();
    } catch (e) {
      setErr(errorMessage(e));
    }
  }

  async function revoke(shareId: string) {
    try {
      await api.revokeShare(shareId);
      load();
    } catch (e) {
      setErr(errorMessage(e));
    }
  }

  const nowIso = new Date().toISOString();
  const state = (s: ShareT) => (s.revoked_at ? t("linkRevoked") : s.expires_at < nowIso ? t("linkExpired") : t("linkActive"));
  const name = (evId: string) => ev.find((e) => e.id === evId)?.original_filename ?? evId;

  if (loadErr) return <ErrorState error={loadErr} />;
  return (
    <div className="space-y-6">
      <Link to={`/incidents/${id}`} className="text-sm text-violet-700 underline"><span className="flip-rtl"><Icon name="left" /></span> {t("back")}</Link>
      <h1 className="text-2xl font-bold">{t("trustedCircle")}</h1>
      <p className="text-sm text-slate-600">{t("shareIntro")}</p>
      {err && <ErrorNote>{err}</ErrorNote>}

      <section className="card space-y-3">
        <h2 className="font-semibold">{t("shareChoose")}</h2>
        {!loaded && <Loading />}
        {loaded && ev.length === 0 && <p className="text-sm text-slate-500">{t("noEvidence")}</p>}
        {ev.map((e) => (
          <label key={e.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={picked.has(e.id)}
              onChange={(x) => {
                const next = new Set(picked);
                if (x.target.checked) next.add(e.id);
                else next.delete(e.id);
                setPicked(next);
              }}
            />
            <bdi className="break-all">{e.original_filename}</bdi>
          </label>
        ))}
        <div className="grid gap-2 sm:grid-cols-[1fr_10rem_auto]">
          <input className="input" placeholder={t("shareLabel")} value={label} onChange={(e) => setLabel(e.target.value)} />
          <select className="input" value={hours} onChange={(e) => setHours(Number(e.target.value))}>
            <option value={1}>{t("expires1h")}</option>
            <option value={24}>{t("expires24h")}</option>
            <option value={168}>{t("expires7d")}</option>
          </select>
          <button className="btn-primary" disabled={picked.size === 0} onClick={create}>{t("createLink")}</button>
        </div>
        <p className="text-xs text-slate-500">{t("shareViewOnlyNote")}</p>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">{t("shareLinks")}</h2>
        {shares.length === 0 && <p className="text-sm text-slate-500">—</p>}
        {shares.map((s) => {
          const active = !s.revoked_at && s.expires_at >= nowIso;
          return (
            <article key={s.id} className="card space-y-2 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <bdi className="font-semibold">{s.recipient_label}</bdi>
                <span className={`rounded-full px-2 py-0.5 text-xs ${active ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-700"}`}>{state(s)}</span>
                <span className="text-xs text-slate-500">{t("expires")} {new Date(s.expires_at).toLocaleString()}</span>
                {active && <button className="btn-danger ms-auto px-3 py-1.5" onClick={() => revoke(s.id)}>{t("revoke")}</button>}
              </div>
              <p className="text-slate-600">{s.evidence_ids.map(name).join(", ")}</p>
              {active && <CopyLink path={`/s/${s.token}`} />}
              <details>
                <summary className="cursor-pointer text-xs text-slate-600">
                  {t("accessHistory")} ({s.access_log.length})
                </summary>
                <ul className="mt-1 text-xs text-slate-600">
                  {s.access_log.map((a, i) => <li key={i}>{new Date(a.at).toLocaleString()}</li>)}
                </ul>
              </details>
            </article>
          );
        })}
      </section>
    </div>
  );
}
