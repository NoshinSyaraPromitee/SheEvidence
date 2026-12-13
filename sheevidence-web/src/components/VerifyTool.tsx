import { Check, X } from "lucide-react";
import Icon from "./Icon";
import { useState } from "react";
import { sha256File } from "../lib/hash";
import { useT } from "../lib/i18n";
import type { IntegrityManifest } from "../lib/types";

type Known = { name: string; sha256: string; uploaded_at: string };
type Result = { hash: string; match: Known | null };

// Runs fully in the browser: the file being checked is never uploaded.
export default function VerifyTool({ known }: { known?: Known[] }) {
  const { t } = useT();
  const [manifest, setManifest] = useState<Known[] | null>(known ?? null);
  const [result, setResult] = useState<Result | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function loadManifest(f: File) {
    try {
      const m = JSON.parse(await f.text()) as IntegrityManifest;
      if (!Array.isArray(m.files)) throw new Error();
      setManifest(m.files.map((x) => ({ name: x.original_filename, sha256: x.sha256, uploaded_at: x.uploaded_at })));
      setErr(null);
    } catch {
      setErr(t("badManifest"));
    }
  }

  async function check(f: File) {
    setBusy(true);
    const hash = await sha256File(f);
    setResult({ hash, match: manifest?.find((k) => k.sha256 === hash) ?? null });
    setBusy(false);
  }

  return (
    <div className="space-y-3">
      {!known && (
        <label className="block">
          <span className="label">{t("verifyStep1")}</span>
          <input type="file" accept="application/json,.json" className="text-sm" onChange={(e) => e.target.files?.[0] && loadManifest(e.target.files[0])} />
        </label>
      )}
      <label className="block">
        <span className="label">{known ? t("verifyPickFile") : t("verifyStep2")}</span>
        <input type="file" className="text-sm" disabled={!manifest} onChange={(e) => e.target.files?.[0] && check(e.target.files[0])} />
      </label>
      {busy && <p className="text-sm text-slate-500">{t("hashing")}</p>}
      {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
      {result && (
        <div className={`rounded-lg p-3 text-sm ${result.match ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-900"}`}>
          <p className="font-semibold">
            {result.match
              ? <><Icon name="check" /> {`${t("verifyMatch")} ${result.match.name} (${new Date(result.match.uploaded_at).toLocaleString()})`}</>
              : <><Icon name="x" /> {t("verifyNoMatch")}</>}
          </p>
          <p className="mt-1 font-mono text-xs break-all">SHA-256: {result.hash}</p>
        </div>
      )}
      <p className="text-xs text-slate-500">{t("hashNote")}</p>
    </div>
  );
}
