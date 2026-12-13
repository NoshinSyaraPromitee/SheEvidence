import { ErrorState } from "../components/ErrorState";
import { useUi } from "../lib/uiText";

export default function NotFound() {
  const ui = useUi();
  return <ErrorState kind="notFound" title={ui("pageMissingTitle")} body={ui("pageMissingBody")} />;
}