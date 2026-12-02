"use client";

import { useRedirect } from "@/hooks/useRedirect";

// /play moved to /computer; old links and bookmarks keep working.
export default function Play() {
  useRedirect("/computer");
  return null;
}
