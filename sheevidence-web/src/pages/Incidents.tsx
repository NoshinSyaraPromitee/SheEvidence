import { ErrorNote, ErrorState } from "../components/ErrorState";
import { useCalm } from "../lib/calm";
import Loading from "../components/Loading";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { PrecisionBadge } from "../components/Badges";
import Blossom from "../components/Blossom";
import { api } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { useT, type Key } from "../lib/i18n";
import { useSafety } from "../lib/safety";
import { CATEGORIES, REGIONS, type Category, type DatePrecision, type Incident, type Region } from "../lib/types";

export default function Incidents() {
  const [loadErr, setLoadErr] = useState<unknown>(null);
  const { t } = useT();
  const { settings } = useSafety();
  const nav = useNavigate();
  const [items, setItems] = useState<Incident[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    title: "",
    category: "harassment" as Category,
    narrative: "",
    occurred_at: "",
    date_precision: "exact" as DatePrecision,
    accounts: "",
    region_code: "" as Region | "",
    share_anonymized: false,
  });

  // The form fills in -> the morning sun grows a little warmer.
  const filled = [form.title.trim(), form.occurred_at, form.narrative.trim(), form.accounts.trim() || form.region_code].filter(Boolean).length;
  useCalm(showForm ? 0.05 + filled * 0.07 : 0);

  useEffect(() => {
    api.listIncidents().then(setItems).catch(setLoadErr);
  }, []);

  async function create(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { accounts, region_code, ...rest } = form;
      const inc = await api.createIncident({
        ...rest,
        region_code: region_code || null,
        involved_accounts: accounts.split(",").map((a) => a.trim()).filter(Boolean),
        title: form.title.trim() || "Notes",
        occurred_at: form.date_precision === "unknown" ? null : form.occurred_at || null,
      });
      nav(`/incidents/${inc.id}`);
    } catch (e2) {
      setErr(errorMessage(e2));
    } finally {
      setBusy(false);
    }
  }

  if (loadErr) return <ErrorState error={loadErr} />;
  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[28px] bg-violet-100/90 backdrop-blur-sm px-6 py-9 sm:px-10 sm:py-12">
        <Blossom className="pointer-events-none absolute -end-10 -top-10 h-56 w-56 opacity-35 sm:h-72 sm:w-72 sm:opacity-70" />
        <div className="relative max-w-xl">
          <h1 className="text-4xl font-bold text-violet-950 sm:text-5xl">{t("homeHeading")}</h1>
          <p className="mt-3 text-lg text-slate-700">{t("homeSub")}</p>
          {!showForm && (
            <button className="btn-primary mt-6 px-6 py-3 text-base" onClick={() => setShowForm(true)}>
              + {t("newIncident")}
            </button>
          )}
        </div>
      </section>
      <h2 className="text-2xl font-bold">{t("incidents")}</h2>

      {err && <ErrorNote>{err}</ErrorNote>}

      {showForm && (
        <form onSubmit={create} className="card grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="title">{t("title")}</label>
            <input id="title" className="input" value={form.title} maxLength={80}
              onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <p className="mt-1 text-xs text-slate-500">{t("titleHint")}</p>
          </div>
          <div>
            <label className="label" htmlFor="cat">{t("category")}</label>
            <select id="cat" className="input" value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value as Category })}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{t(`cat_${c}`)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="prec">{t("precision")}</label>
            <select id="prec" className="input" value={form.date_precision}
              onChange={(e) => setForm({ ...form, date_precision: e.target.value as DatePrecision })}>
              <option value="exact">{t("prec_exact")}</option>
              <option value="approximate">{t("prec_approximate")}</option>
              <option value="unknown">{t("prec_unknown")}</option>
            </select>
          </div>
          {form.date_precision !== "unknown" && (
            <div>
              <label className="label" htmlFor="date">{t("occurredAt")}</label>
              <input id="date" type="date" className="input" value={form.occurred_at}
                max={new Date().toISOString().slice(0, 10)}
                onChange={(e) => setForm({ ...form, occurred_at: e.target.value })} />
            </div>
          )}
          <div className="sm:col-span-2">
            <label className="label" htmlFor="narr">{t("narrative")}</label>
            <textarea id="narr" rows={5} className="input" value={form.narrative}
              onChange={(e) => setForm({ ...form, narrative: e.target.value })} />
            <p className="mt-1 text-xs text-slate-500">{t("narrativeHint")}</p>
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="acc">{t("accountsInvolved")}</label>
            <input id="acc" className="input" value={form.accounts} placeholder="@handle, +8801…"
              onChange={(e) => setForm({ ...form, accounts: e.target.value })} />
            <p className="mt-1 text-xs text-slate-500">{t("accountsHint")}</p>
          </div>
          <div>
            <label className="label" htmlFor="region">{t("region")}</label>
            <select id="region" className="input" value={form.region_code}
              onChange={(e) => setForm({ ...form, region_code: e.target.value as Region | "" })}>
              <option value="">{t("regionNone")}</option>
              {REGIONS.map((r) => <option key={r} value={r}>{t(`region_${r}` as Key)}</option>)}
            </select>
          </div>
          <label className="flex items-start gap-2 self-end text-sm">
            <input type="checkbox" className="mt-1" checked={form.share_anonymized}
              onChange={(e) => setForm({ ...form, share_anonymized: e.target.checked })} />
            <span>{t("shareAnonymized")}<span className="block text-xs text-slate-500">{t("shareAnonymizedHint")}</span></span>
          </label>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" className="btn-ghost" onClick={() => setShowForm(false)}>{t("cancel")}</button>
            <button className="btn-primary" disabled={busy}>{busy ? t("saving") : t("save")}</button>
          </div>
        </form>
      )}

      {items === null && !err && <Loading />}
      {items?.length === 0 && !showForm && (
        <div className="card text-center text-slate-600">{t("noIncidents")}</div>
      )}
      <ul className="grid gap-3 sm:grid-cols-2">
        {items?.map((i) => (
          <li key={i.id}>
            <Link to={`/incidents/${i.id}`} className="card block transition hover:border-violet-400">
              {/* Discreet mode: nothing sensitive on the home list, only a neutral label and date. */}
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-semibold">{settings.discreet ? t("discreetItem") : i.title}</h2>
                {!settings.discreet && <span className="text-xs text-slate-500">{t(`cat_${i.category}`)}</span>}
              </div>
              <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                {!settings.discreet && <PrecisionBadge p={i.date_precision} />}
                {!settings.discreet && <span>{i.occurred_at ?? "—"}</span>}
                <span className="ms-auto">
                  {t("created")} {new Date(i.created_at).toLocaleDateString()}
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
