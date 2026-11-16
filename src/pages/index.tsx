import { useRedirect } from "@/hooks/useRedirect";

// Analysis moved from / to /analysis. Until the landing page exists, / forwards there.
export default function Home() {
  useRedirect("/analysis");
  return null;
}
