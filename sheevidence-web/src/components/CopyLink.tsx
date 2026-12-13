import { Check } from "lucide-react";
import Icon from "./Icon";
import { useState } from "react";
import { useT } from "../lib/i18n";

export default function CopyLink({ path }: { path: string }) {
  const { t } = useT();
  const [copied, setCopied] = useState(false);
  const url = `${window.location.origin}${path}`;
  return (
    <div className="mt-2 flex items-center gap-2">
      <input className="input font-mono text-xs" readOnly value={url} onFocus={(e) => e.target.select()} />
      <button
        className="btn-ghost px-3 py-1.5"
        onClick={async () => {
          await navigator.clipboard.writeText(url);
          setCopied(true);
        }}
      >
        {copied ? <><Icon name="check" /> {t("copied")}</> : t("copy")}
      </button>
    </div>
  );
}
