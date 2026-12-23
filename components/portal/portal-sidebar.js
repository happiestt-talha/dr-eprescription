"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { KeyRound, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/brand/logo";
import { ReportPending, useLinkHighlight } from "@/components/ui/link-highlight";
import { LinkPending } from "@/components/ui/link-pending";
import { BottomNav } from "@/components/portal/bottom-nav";
import { CommandPalette, Kbd } from "@/components/portal/command-palette";
import { AccountMenu } from "@/components/portal/account-menu";

const ACCOUNT_ACTION = { href: "/account/password", label: "Change password", icon: KeyRound, keywords: "account" };

// By slot, not role: a toast has a dialog role too.
const OPEN_DIALOG = '[data-slot="dialog-content"], [data-slot="alert-dialog-content"], [data-slot="sheet-content"]';

const noSubscription = () => () => {};
const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform);

/** Ctrl+K / ⌘K opens and closes quick search, unless another dialog is open. */
function useQuickSearch() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    function onKeyDown(e) {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key?.toLowerCase() !== "k") return;
      e.preventDefault(); // the browser's own Ctrl+K
      if (open) setOpen(false);
      else if (!document.querySelector(OPEN_DIALOG)) setOpen(true);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);
  return [open, setOpen];
}

function NavContent({ links, pathname, user }) {
  const { target, report } = useLinkHighlight(links.find((l) => pathname.startsWith(l.href))?.href);
  const index = links.findIndex((l) => l.href === target);
  return (
    <div className="flex h-full flex-col justify-between">
      <nav aria-label="Main" className="flex-1 overflow-y-auto p-3">
        <div className="relative space-y-0.5">
          {/* One highlight for the whole list. It's exactly one item tall, so it
              moves by its own height plus the 2px gap per item. */}
          <span
            aria-hidden="true"
            style={{ translate: `0 calc(${Math.max(0, index)} * (100% + 2px))` }}
            className={cn(
              "absolute inset-x-0 top-0 mb-0! h-11 rounded-md bg-sidebar-accent transition-[translate,opacity] duration-(--motion-base) ease-standard md:h-9",
              index < 0 && "opacity-0"
            )}
          />
          {links.map(({ href, label, icon: Icon }) => {
            const lit = href === target;
            return (
              <Link
                key={href}
                href={href}
                aria-current={pathname.startsWith(href) ? "page" : undefined}
                className={cn(
                  "relative flex h-11 items-center gap-3 rounded-md px-3 text-sm transition-colors duration-(--motion-fast) md:h-9",
                  lit ? "font-medium text-foreground" : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                )}
              >
                <ReportPending id={href} report={report} />
                <Icon className={cn("size-4 shrink-0", lit && "text-primary")} strokeWidth={1.75} aria-hidden="true" />
                <span className="flex-1 truncate">{label}</span>
                <LinkPending className="text-muted-foreground" />
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="border-t p-2">
        <AccountMenu name={user?.name} role={user?.role} />
      </div>
    </div>
  );
}

/**
 * Portal navigation: a persistent sidebar on desktop; on phones a header
 * (logo, quick search, account) and a bottom bar (bottom-nav.js). The account
 * menu (password, theme, sign out) also sits in the sidebar's
 * footer. `quickSearch` is what Ctrl+K finds for this role (see
 * command-palette.jsx). Used by every staff role's layout.
 */
export function PortalSidebar({ links, subtitle, user, quickSearch }) {
  const pathname = usePathname();
  const [searching, setSearching] = useQuickSearch();
  const modKey = useSyncExternalStore(noSubscription, isMac, () => false) ? "⌘" : "Ctrl";

  const logo = <Logo markClassName="h-7" wordClassName="h-[18px]" px={28} subtitle={subtitle} />;
  const sidebarLogo = <Logo markClassName="h-7" wordClassName="h-[18px]" px={28} subtitle={subtitle} bg="var(--sidebar)" />;

  return (
    <>
      <div className="sticky top-0 z-30 flex h-(--phone-header) w-full shrink-0 items-center gap-1 border-b bg-background pt-(--safe-top) pr-2.5 pl-4 md:hidden">
        <Link href={links[0].href} aria-label="MedScript, first page" className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {logo}
        </Link>
        <button
          type="button"
          onClick={() => setSearching(true)}
          aria-label="Quick search"
          className="ml-auto flex size-11 items-center justify-center rounded-md text-foreground transition-colors hover:bg-accent">
          <Search className="size-5" strokeWidth={1.75} aria-hidden="true" />
        </button>
        <AccountMenu name={user?.name} role={user?.role} compact side="bottom" align="end" />
      </div>

      {/* Fixed to the viewport; the layout pads the content column by the same w-60. */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[calc(15rem+var(--safe-left))] flex-col border-r bg-sidebar pb-(--safe-bottom) pl-(--safe-left) md:flex">
        <div className="flex h-14 items-center px-4">{sidebarLogo}</div>
        <div className="px-3 pt-1">
          <button
            type="button"
            onClick={() => setSearching(true)}
            aria-keyshortcuts="Control+K Meta+K"
            className="flex h-9 w-full items-center gap-3 rounded-md border bg-background px-3 text-sm text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
            <Search className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="flex-1 text-left">Search</span>
            <span aria-hidden="true">
              <Kbd>{modKey} K</Kbd>
            </span>
          </button>
        </div>
        <div className="flex-1 overflow-hidden">
          <NavContent links={links} pathname={pathname} user={user} />
        </div>
      </aside>

      <BottomNav links={links} pathname={pathname} />

      <CommandPalette
        open={searching}
        onOpenChange={setSearching}
        links={links}
        config={{ ...quickSearch, actions: [...quickSearch.actions, ACCOUNT_ACTION] }}
        userId={user?.id}
        modKey={modKey}
      />
    </>
  );
}
