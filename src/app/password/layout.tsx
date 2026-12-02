import type { ReactNode } from "react";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Change password",
  description: "Change your account password.",
  path: "/password",
  noindex: true,
});

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
