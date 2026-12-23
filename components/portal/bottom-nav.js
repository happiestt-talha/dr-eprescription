"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MoreHorizontal } from "lucide-react";
import { ReportPending, useLinkHighlight } from "@/components/ui/link-highlight";
import { LinkPending } from "@/components/ui/link-pending";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const itemClass = "relative flex h-14 min-w-0 flex-col items-center justify-center gap-0.5 text-[0.6875rem] outline-none transition-colors duration-(--motion-fast) focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset";
const colour = (lit) => (lit ? "font-semibold text-primary" : "font-medium text-muted-foreground");

function ItemIcon({ icon: Icon, lit }) {
  return (
    <span className={cn("flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-(--motion-fast)", lit && "bg-primary/12")}>
      <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
    </span>
  );
}

/**
 * Staff navigation on phones, in thumb reach. Links marked `more` go in a sheet
 * behind "More". Hidden on form pages (data-form-page) and from md up, both
 * with room for the page's end, by rules in app/globals.css.
 */
export function BottomNav({ links, pathname }) {
  const [open, setOpen] = useState(false);
  // The sheet stays open, showing progress, until the chosen page arrives.
  const [shownPath, setShownPath] = useState(pathname);
  if (pathname !== shownPath) {
    setShownPath(pathname);
    setOpen(false);
  }
  const { target, report } = useLinkHighlight(links.find((l) => pathname.startsWith(l.href))?.href);
  const main = links.filter((l) => !l.more);
  const more = links.filter((l) => l.more);
  const moreLit = more.some((l) => l.href === target);

  // Turned sideways, a large phone gets the sidebar instead.
  useEffect(() => {
    const wide = window.matchMedia("(width >= 48rem)");
    const close = () => wide.matches && setOpen(false);
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, []);

  return (
    <nav
      aria-label="Main"
      data-bottom-nav
      className="fixed inset-x-0 bottom-0 z-30 grid auto-cols-fr grid-flow-col border-t bg-background pr-(--safe-right) pb-(--safe-bottom) pl-(--safe-left) md:hidden">
      {main.map(({ href, label, icon }) => (
        <Link key={href} href={href} aria-current={pathname.startsWith(href) ? "page" : undefined} className={cn(itemClass, colour(href === target))}>
          <ReportPending id={href} report={report} />
          <ItemIcon icon={icon} lit={href === target} />
          <span className="max-w-full truncate px-1">{label}</span>
          <LinkPending className="absolute top-1.5 right-[calc(50%-2.25rem)]" />
        </Link>
      ))}
      {more.length ? (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger className={cn(itemClass, colour(moreLit))}>
            <ItemIcon icon={MoreHorizontal} lit={moreLit} />
            <span>More</span>
            {moreLit ? <span className="sr-only">, includes the current page</span> : null}
          </SheetTrigger>
          <SheetContent side="bottom" className="gap-0 rounded-t-2xl p-2 pb-[calc(0.5rem+var(--safe-bottom))]">
            <SheetHeader className="flex h-12 justify-center px-3 py-0">
              <SheetTitle>More pages</SheetTitle>
            </SheetHeader>
            {more.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => pathname === href && setOpen(false)}
                aria-current={pathname.startsWith(href) ? "page" : undefined}
                className={cn("flex h-12 items-center gap-3 rounded-lg px-3 text-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring", href === target && "bg-accent font-medium")}>
                <ReportPending id={href} report={report} />
                <Icon className={cn("size-5 text-muted-foreground", href === target && "text-primary")} strokeWidth={1.75} aria-hidden="true" />
                <span className="flex-1">{label}</span>
                <LinkPending />
              </Link>
            ))}
          </SheetContent>
        </Sheet>
      ) : null}
    </nav>
  );
}
