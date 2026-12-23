"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { autosavedVersion } from "@/lib/draft-saver";

/** After Back, the router may show a draft as it was before this tab autosaved it: load it again. */
export function DraftFreshness({ id, version }) {
  const router = useRouter();
  useEffect(() => {
    const saved = autosavedVersion(id);
    if (saved && saved !== version) router.refresh();
  }, [id, version, router]);
  return null;
}
