import { ErrorNote } from "./ErrorState";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { formatBytes, shortHash } from "../lib/hash";
import { useT } from "../lib/i18n";
import type { WitnessInvite, WitnessStatement } from "../lib/types";
import CopyLink from "./CopyLink";

export default function WitnessPanel({ incidentId }: { incidentId: string }) {
  const { t } = useT();
  const [invites, setInvites] = useState<WitnessInvite[]>([]);
  const [statements, setStatements] = useState<WitnessStatement[]>([]);
  const [label, setLabel] = useState("");
  const [hours, setHours] = useState(72);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.listWitnessInvites(incidentId), api.listWitnessStatements(incidentId)])
      .then(([i, s]) => {
        setInvites(i);
        setStatements(s);
      })
      .catch((e) => setErr(errorMessage(e)));
  }, [incidentId]);

  async function create() {
    try {
      const inv = await api.createWitnessInvite(incidentId, label, hours);
      setInvites((xs) => [...xs, inv]);
      setLabel("");
    } catch (e) {
      setErr(errorMessage(e));
    }
  }

  async function view(fileId: string) {
    try {
      window.open(await api.getWitnessFileUrl(fileId), "_blank", "noopener,noreferrer");
    } catch (e) {
      setErr(errorMessage(e));
    }
  }

  const status = (i: WitnessInvite) =>
    i.used_at ? t("linkUsed") : i.expires_at < new Date().toISOString() ? t("linkExpired") : t("linkActive");

  return (
    <section className="card space-y-4">
      <div>
        <h2 className="font-semibold">{t("witnessTitle")}</h2>
        <p className="text-xs text-slate-500">{t("witnessIntro")}</p>
      </div>
      {err && <ErrorNote>{err}</ErrorNote>}

      <div className="grid gap-2 sm:grid-cols-[1fr_10rem_auto]">
        <input className="input" placeholder={t("witnessLabel")} value={label} onChange={(e) => setLabel(e.target.value)} />
        <select className="input" value={hours} onChange={(e) => setHours(Number(e.target.value))}>
          <option value={24}>{t("expires24h")}</option>
          <option value={72}>{t("expires3d")}</option>
          <option value={168}>{t("expires7d")}</option>
        </select>
        <button className="btn-primary" onClick={create}>{t("createLink")}</button>
      </div>

      {invites.length > 0 && (
        <ul className="space-y-2 text-sm">
          {invites.map((i) => (
            <li key={i.id} className="rounded-lg border border-slate-200 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <bdi className="font-medium">{i.label}</bdi>
                <span className="text-xs text-slate-500">{status(i)} · {t("expires")} {new Date(i.expires_at).toLocaleString()}</span>
              </div>
              {!i.used_at && <CopyLink path={`/w/${i.token}`} />}
            </li>
          ))}
        </ul>
      )}

      {statements.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold">{t("witnessStatements")}</h3>
          <p className="text-xs text-slate-500">{t("witnessReadOnly")}</p>
          {statements.map((s) => (
            <article key={s.id} className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm">
              <p className="text-xs text-slate-600">
                {s.witness_name ?? t("anonymousWitness")} · {new Date(s.submitted_at).toLocaleString()}
              </p>
              {s.statement && <p className="mt-1 whitespace-pre-wrap" dir="auto">{s.statement}</p>}
              {s.files.map((f) => (
                <p key={f.id} className="mt-1 text-xs">
                  <button className="text-violet-700 underline" onClick={() => view(f.id)}><bdi>{f.original_filename}</bdi></button>{" "}
                  ({formatBytes(f.size)}, SHA-256 <span className="font-mono">{shortHash(f.sha256)}</span>)
                </p>
              ))}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
