import type { ReactNode } from "react";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Forgot password",
  description: "How to get your password reset.",
  path: "/forgot-password",
  noindex: true,
});

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
