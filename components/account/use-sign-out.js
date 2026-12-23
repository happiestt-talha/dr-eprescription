"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { forgetRecentPatients } from "@/lib/recent-patients";
import { confirmLeave } from "@/components/ui/leave-guard";

/** Sign out with progress. `status` is "idle", "pending" (until the page changes) or "failed". */
export function useSignOut() {
  const [status, setStatus] = useState("idle");
  async function run() {
    if (status === "pending") return;
    setStatus("pending");
    forgetRecentPatients();
    try {
      await signOut({ callbackUrl: "/login" });
    } catch {
      setStatus("failed");
    }
  }
  // Asks first if a form on the page has unsaved work.
  return { status, signOut: () => confirmLeave(run) };
}
