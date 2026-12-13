import { Check, Sparkles, X } from "lucide-react";
import Icon from "./Icon";
import { useT } from "../lib/i18n";
import type { DatePrecision, ReviewStatus } from "../lib/types";

export function AiBadge({ status }: { status: ReviewStatus }) {
  const { t } = useT();
  return status === "approved" ? (
    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
      <Icon name="check" /> {t("reviewed")}
    </span>
  ) : (
    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-900">
      <Icon name="spark" /> {t("aiGenerated")}
    </span>
  );
}

const precColor: Record<DatePrecision, string> = {
  exact: "bg-sky-100 text-sky-900",
  approximate: "bg-violet-100 text-violet-900",
  unknown: "bg-slate-200 text-slate-700",
};

export function PrecisionBadge({ p }: { p: DatePrecision }) {
  const { t } = useT();
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${precColor[p]}`}>
      {t(`prec_${p}`)}
    </span>
  );
}

export function HashMatch({ client, server }: { client: string; server: string | null }) {
  const { t } = useT();
  if (!server) return <span className="text-xs text-slate-500">…</span>;
  const ok = client === server;
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        ok ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"
      }`}
    >
      {ok ? <><Icon name="check" /> {t("hashMatch")}</> : <><Icon name="x" /> {t("hashMismatch")}</>}
    </span>
  );
}