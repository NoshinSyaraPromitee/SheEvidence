import { ErrorNote, ErrorState } from "../components/ErrorState";
import { useCalm } from "../lib/calm";
import Icon from "../components/Icon";
import Loading from "../components/Loading";
import { useEffect, useState, type FormEvent } from "react";
import { useParams } from "react-router";
import { api } from "../lib/api";
import { ALLOWED_MIME, MAX_FILE_BYTES } from "../lib/config";
import { errorMessage } from "../lib/errors";
import { useT } from "../lib/i18n";

export default function WitnessSubmit() {
  const [loadErr, setLoadErr] = useState<unknown>(null);
  const { token = "" } = useParams();
  const { t } = useT();
  const [invite, setInvite] = useState<{ label: string; expires_at: string } | null>(null);
  const [name, setName] = useState("");
  const [statement, setStatement] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  useCalm(done ? 1 : 0.1 + (name.trim() ? 0.1 : 0) + Math.min(statement.trim().length / 300, 1) * 0.4 + (files.length ? 0.15 : 0));

  useEffect(() => {
    api.checkWitnessInvite(token).then(setInvite).catch(setLoadErr);
  }, [token]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await api.submitWitnessStatement(token, { witness_name: name || null, statement, files });
      setDone(true);
    } catch (e2) {
      setErr(errorMessage(e2));
    } finally {
      setBusy(false);
    }
  }

  if (done) return <p className="card text-emerald-800"><Icon name="check" /> {t("witnessThanks")}</p>;
  if (loadErr) return <ErrorState error={loadErr} />;
  if (!invite) return <Loading />;

  return (
    <form onSubmit={submit} className="space-y-4">
      <h1 className="text-xl font-bold">{t("witnessFormTitle")}</h1>
      <p className="text-sm text-slate-600">{t("witnessFormIntro")}</p>
      <p className="text-xs text-slate-500">{t("expires")} {new Date(invite.expires_at).toLocaleString()}</p>
      <label className="block">
        <span className="label">{t("witnessName")}</span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
      </label>
      <label className="block">
        <span className="label">{t("witnessStatement")}</span>
        <textarea className="input" rows={8} value={statement} onChange={(e) => setStatement(e.target.value)} />
      </label>
      <label className="block">
        <span className="label">{t("witnessFiles")}</span>
        <input
          type="file"
          multiple
          accept={ALLOWED_MIME.join(",")}
          className="text-sm"
          onChange={(e) => {
            const list = Array.from(e.target.files ?? []);
            const bad = list.find((f) => !ALLOWED_MIME.includes(f.type) || f.size > MAX_FILE_BYTES);
            setErr(bad ? `${bad.name}: ${t("badType")} / ${t("tooBig")}` : null);
            setFiles(bad ? [] : list);
          }}
        />
      </label>
      {err && <ErrorNote>{err}</ErrorNote>}
      <p className="text-xs text-slate-500">{t("witnessOnce")}</p>
      <button className="btn-primary" disabled={busy || (!statement.trim() && files.length === 0)}>
        {busy ? t("saving") : t("witnessSend")}
      </button>
      {busy && <Loading compact label={t("saving")} />}
    </form>
  );
}
