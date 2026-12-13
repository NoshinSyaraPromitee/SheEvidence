import VerifyTool from "../components/VerifyTool";
import { useT } from "../lib/i18n";

export default function Verify() {
  const { t } = useT();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("verifyTitle")}</h1>
      <p className="text-sm text-slate-600">{t("verifyIntro")}</p>
      <div className="card"><VerifyTool /></div>
    </div>
  );
}
