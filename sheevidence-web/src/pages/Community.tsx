import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { useT, type Key } from "../lib/i18n";
import type { CommunityBucket, CommunityInsights } from "../lib/types";

function Bars({ title, buckets, prefix, threshold }: { title: string; buckets: CommunityBucket[]; prefix: string; threshold: number }) {
  const { t } = useT();
  const max = Math.max(1, ...buckets.map((b) => b.count ?? 0));
  return (
    <section className="card space-y-2">
      <h2 className="font-semibold">{title}</h2>
      <ul className="space-y-1.5 text-sm">
        {buckets.map((b) => (
          <li key={b.label} className="grid grid-cols-[9rem_1fr_4rem] items-center gap-2">
            <span>{t(`${prefix}${b.label}` as Key)}</span>
            <span className="h-3 rounded bg-slate-100">
              {b.count !== null && <span className="block h-3 rounded bg-violet-600" style={{ width: `${(b.count / max) * 100}%` }} />}
            </span>
            <span className="text-right text-xs text-slate-600">{b.count ?? `< ${threshold}`}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const GUIDES = ["scam", "recruit", "general"] as const;

export default function Community() {
  const { t } = useT();
  const [data, setData] = useState<CommunityInsights | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api.getCommunityInsights().then(setData).catch((e) => setErr(errorMessage(e)));
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("community")}</h1>
      <p className="text-sm text-slate-600">{t("communityIntro")}</p>
      {err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{err}</p>}
      {data && (
        <div className="grid gap-4 md:grid-cols-2">
          <Bars title={t("byCategory")} buckets={data.by_category} prefix="cat_" threshold={data.threshold} />
          <Bars title={t("byRegion")} buckets={data.by_region} prefix="region_" threshold={data.threshold} />
        </div>
      )}
      <p className="text-xs text-slate-500">{data && t("communitySafeguards").replace("{n}", String(data.threshold))}</p>
      <div className="grid gap-4 md:grid-cols-3">
        {GUIDES.map((g) => (
          <section key={g} className="card space-y-2">
            <h2 className="font-semibold">{t(`guide_${g}` as Key)}</h2>
            <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
              {t(`guide_${g}_items` as Key).split("|").map((x) => <li key={x}>{x}</li>)}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
