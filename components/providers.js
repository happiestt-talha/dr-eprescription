"use client";

import { SessionProvider } from "next-auth/react";
import { ThemeProvider } from "next-themes";
import { LeaveGuardDialog } from "@/components/ui/leave-guard";
import { OfflineBanner } from "@/components/ui/offline-banner";
import { Toaster } from "@/components/ui/toast";

export function Providers({ children }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <SessionProvider>{children}</SessionProvider>
      <LeaveGuardDialog />
      <OfflineBanner />
      <Toaster />
    </ThemeProvider>
  );
}
