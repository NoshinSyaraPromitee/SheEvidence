import Loading from "../components/Loading";
import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { api } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { formatBytes } from "../lib/hash";
import { useT } from "../lib/i18n";
import type { SharedView } from "../lib/types";

export default function ShareView() {
  const { token = "" } = useParams();
  const { t } = useT();
  const [data, setData] = useState<SharedView | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api.openShare(token).then(setData).catch((e) => setErr(errorMessage(e)));
  }, [token]);

  if (err) return <p className="card text-slate-700">{err}</p>;
  if (!data) return <Loading />;

  return (
    <div className="space-y-4" onContextMenu={(e) => e.preventDefault()}>
      <h1 className="text-xl font-bold">{t("sharedWithYou")}</h1>
      <p className="text-sm text-slate-600">
        {t("sharedFor")} {data.recipient_label} · {t("expires")} {new Date(data.expires_at).toLocaleString()}
      </p>
      <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">{t("viewOnlyNotice")}</p>
      {data.files.map((f) => (
        <figure key={f.id} className="card space-y-2">
          <figcaption className="text-sm">
            <bdi className="font-semibold break-all">{f.original_filename}</bdi>
            <span className="text-slate-500"> · {formatBytes(f.size)} · {t("uploadedAt")} {new Date(f.uploaded_at).toLocaleString()}</span>
          </figcaption>
          <div className="flex min-h-48 items-center justify-center overflow-hidden rounded-lg bg-slate-100">
            {!f.url ? (
              <span className="text-sm text-slate-500">{t("fileUnavailable")}</span>
            ) : f.mime.startsWith("image/") ? (
              <img src={f.url} alt={f.original_filename} draggable={false} className="max-h-[32rem] object-contain select-none" />
            ) : (
              <iframe src={`${f.url}#toolbar=0`} title={f.original_filename} className="h-[32rem] w-full" />
            )}
          </div>
          <p className="font-mono text-xs break-all text-slate-500">SHA-256 {f.sha256}</p>
        </figure>
      ))}
    </div>
  );
}
