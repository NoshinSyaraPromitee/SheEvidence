import { ArrowLeft } from "lucide-react";
import { useCalm } from "../lib/calm";
import Icon from "../components/Icon";
import Loading from "../components/Loading";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { api } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { useT, type Key } from "../lib/i18n";
import type { Artifacts, EvidenceItem, Incident, WitnessStatement } from "../lib/types";

type Kind = "incident" | "event" | "transaction" | "evidence" | "date" | "witness";
interface Node { id: string; kind: Kind; label: string; col: number }
interface Edge { from: string; to: string }

const MONEY = /\b(taka|tk|bdt|money|payment|paid|send \d+|bkash|nagad|transfer\w*)\b|টাকা|বিকাশ|নগদ/i;
const COLOR: Record<Kind, string> = {
  incident: "#6d28d9",
  event: "#0284c7",
  transaction: "#b45309",
  evidence: "#047857",
  date: "#475569",
  witness: "#be185d",
};
const COL_X = [20, 250, 500, 750];
const W = 200;
const H = 40;
const GAP = 56;
const short = (s: string, n = 28) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

function build(inc: Incident, ev: EvidenceItem[], art: Artifacts, wit: WitnessStatement[]) {
  const nodes: Node[] = [{ id: inc.id, kind: "incident", label: inc.title, col: 0 }];
  const edges: Edge[] = [];
  const events = (art.timeline?.events ?? []).filter((e) => e.review_status !== "removed");
  const usedEvidence = new Set<string>();
  const dates = new Map<string, string>();

  for (const e of events) {
    nodes.push({ id: e.id, kind: MONEY.test(e.event) ? "transaction" : "event", label: e.event, col: 1 });
    edges.push({ from: inc.id, to: e.id });
    if (ev.some((x) => x.id === e.source_evidence_id)) {
      edges.push({ from: e.id, to: e.source_evidence_id });
      usedEvidence.add(e.source_evidence_id);
    }
    if (e.date) {
      const d = e.date.slice(0, 10);
      if (!dates.has(d)) dates.set(d, `date:${d}`);
      edges.push({ from: e.id, to: dates.get(d)! });
    }
  }
  for (const x of ev) {
    nodes.push({ id: x.id, kind: "evidence", label: x.original_filename, col: 2 });
    if (!usedEvidence.has(x.id)) edges.push({ from: inc.id, to: x.id });
  }
  for (const w of wit) {
    nodes.push({ id: w.id, kind: "witness", label: w.witness_name ?? w.statement, col: 2 });
    edges.push({ from: inc.id, to: w.id });
  }
  for (const [d, id] of [...dates].sort()) nodes.push({ id, kind: "date", label: d, col: 3 });
  return { nodes, edges };
}

export default function Graph() {
  useCalm(0.85);
  const { id = "" } = useParams();
  const { t } = useT();
  const [data, setData] = useState<{ inc: Incident; ev: EvidenceItem[]; art: Artifacts; wit: WitnessStatement[] } | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.getIncident(id), api.listEvidence(id), api.getArtifacts(id), api.listWitnessStatements(id)])
      .then(([inc, ev, art, wit]) => setData({ inc, ev, art, wit }))
      .catch((e) => setErr(errorMessage(e)));
  }, [id]);

  const graph = useMemo(() => (data ? build(data.inc, data.ev, data.art, data.wit) : null), [data]);
  if (!graph) return err ? <p className="text-slate-500">{err}</p> : <Loading />;

  const pos = new Map<string, { x: number; y: number }>();
  const perCol = [0, 0, 0, 0];
  for (const n of graph.nodes) pos.set(n.id, { x: COL_X[n.col], y: 20 + perCol[n.col]++ * GAP });
  const height = Math.max(...perCol) * GAP + 20;
  const linked = (e: Edge) => sel !== null && (e.from === sel || e.to === sel);
  const near = new Set(graph.edges.filter(linked).flatMap((e) => [e.from, e.to]));

  return (
    <div className="space-y-4">
      <Link to={`/incidents/${id}`} className="text-sm text-violet-700 underline"><span className="flip-rtl"><Icon name="left" /></span> {t("back")}</Link>
      <h1 className="text-2xl font-bold">{t("graph")}</h1>
      <p className="text-sm text-slate-600">{t("graphIntro")}</p>
      <ul className="flex flex-wrap gap-3 text-xs">
        {(Object.keys(COLOR) as Kind[]).map((k) => (
          <li key={k} className="flex items-center gap-1">
            <span className="h-3 w-3 rounded" style={{ background: COLOR[k] }} /> {t(`node_${k}` as Key)}
          </li>
        ))}
      </ul>
      <div className="card overflow-x-auto p-2">
        <svg viewBox={`0 0 ${COL_X[3] + W + 20} ${height}`} className="min-w-[760px]" role="img" aria-label={t("graph")}>
          {graph.edges.map((e, i) => {
            const a = pos.get(e.from)!;
            const b = pos.get(e.to)!;
            const x1 = a.x + W, y1 = a.y + H / 2, x2 = b.x, y2 = b.y + H / 2, mx = (x1 + x2) / 2;
            return (
              <path key={i} d={`M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`} fill="none"
                stroke={linked(e) ? "#6d28d9" : "#cbd5e1"} strokeWidth={linked(e) ? 2.5 : 1.5} />
            );
          })}
          {graph.nodes.map((n) => {
            const p = pos.get(n.id)!;
            const dim = sel !== null && !near.has(n.id) && n.id !== sel;
            return (
              <g key={n.id} transform={`translate(${p.x},${p.y})`} opacity={dim ? 0.3 : 1} className="cursor-pointer"
                onClick={() => setSel(sel === n.id ? null : n.id)} tabIndex={0} role="button"
                onKeyDown={(e) => e.key === "Enter" && setSel(sel === n.id ? null : n.id)}>
                <title>{n.label}</title>
                <rect width={W} height={H} rx={8} fill="white" stroke={COLOR[n.kind]} strokeWidth={n.id === sel ? 3 : 1.5} />
                <rect width={6} height={H} rx={3} fill={COLOR[n.kind]} />
                <text x={14} y={25} fontSize={12} fill="#0f172a">{short(n.label)}</text>
              </g>
            );
          })}
        </svg>
      </div>
      {graph.nodes.length === 1 && <p className="text-sm text-slate-500">{t("graphEmpty")}</p>}
    </div>
  );
}
