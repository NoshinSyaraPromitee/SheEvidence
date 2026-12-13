import { ExternalLink } from "lucide-react";
import Icon from "../components/Icon";
import { RESOURCE_TEXT } from "../data/resourceText";
import { AnimationCredit } from "../components/Loading";
import Loading from "../components/Loading";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { useT } from "../lib/i18n";
import type { Country, Resource } from "../lib/types";

export default function Resources() {
  const { t, lang } = useT();
  const tx = (r: Resource) => ({ ...r, ...(RESOURCE_TEXT[r.id]?.[lang] ?? {}) });
  const [country, setCountry] = useState<Country>("BD");
  const [items, setItems] = useState<Resource[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setItems(null);
    api.listResources(country).then(setItems).catch((e) => setErr(errorMessage(e)));
  }, [country]);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">{t("resources")}</h1>
      <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">{t("notEmergency")}</p>

      <div role="tablist" className="flex gap-2">
        {(["BD", "PK"] as Country[]).map((c) => (
          <button key={c} role="tab" aria-selected={country === c}
            className={country === c ? "btn-primary" : "btn-ghost"} onClick={() => setCountry(c)}>
            {c === "BD" ? "Bangladesh" : "Pakistan"}
          </button>
        ))}
      </div>

      {err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{err}</p>}
      {items === null && !err && <Loading />}
      {items?.length === 0 && <p className="card text-slate-600">{t("pkPending")}</p>}

      <ul className="grid gap-3 md:grid-cols-2">
        {items?.map((r) => (
          <li key={r.id} className="card space-y-2">
            <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-medium text-violet-900">
              {t(`res_${r.category}`)}
            </span>
            <h2 className="font-semibold" dir="auto">{tx(r).organization}</h2>
            <p className="text-sm text-slate-700" dir="auto">{tx(r).purpose}</p>
            <p className="text-sm font-medium" dir="auto">{tx(r).contact}</p>
            {r.url && (
              <a href={r.url} target="_blank" rel="noopener noreferrer" className="block text-sm text-violet-700 underline break-all">
                {r.url}
              </a>
            )}
            <p className="flex flex-wrap gap-x-3 text-xs text-slate-500">
              <span>{t("verified")}: {r.verified_at}</span>
              <a href={r.source_url} target="_blank" rel="noopener noreferrer" className="underline">
                {t("sourceLink")} <Icon name="external" />
              </a>
            </p>
          </li>
        ))}
      </ul>
      <p className="mt-10 text-center text-xs text-slate-500"><AnimationCredit /></p>
    </div>
  );
}