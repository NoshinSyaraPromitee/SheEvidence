import { useEffect, useRef } from "react";
import { useT } from "../lib/i18n";

export default function ConsentDialog({
  open,
  onAgree,
  onClose,
}: {
  open: boolean;
  onAgree: () => void;
  onClose: () => void;
}) {
  const { t } = useT();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="consent-title"
      className="m-auto w-[min(92vw,32rem)] rounded-2xl p-0 backdrop:bg-slate-900/60"
    >
      <div className="space-y-4 p-6">
        <h2 id="consent-title" className="text-lg font-semibold">
          {t("consentTitle")}
        </h2>
        <ul className="list-disc space-y-2 ps-5 text-sm text-slate-700">
          <li>{t("consentBody1")}</li>
          <li>{t("consentBody2")}</li>
          <li>{t("consentBody3")}</li>
        </ul>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-ghost" onClick={onClose}>
            {t("consentDecline")}
          </button>
          <button type="button" className="btn-primary" onClick={onAgree}>
            {t("consentAgree")}
          </button>
        </div>
      </div>
    </dialog>
  );
}
