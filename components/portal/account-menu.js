"use client";

import { Suspense, use, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Menu } from "@base-ui/react/menu";
import { ChevronsUpDown, KeyRound, LogOut, Monitor, Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { confirmLeave } from "@/components/ui/leave-guard";
import { useSignOut } from "@/components/account/use-sign-out";

const ROLE_LABELS = {
  admin: "Administrator",
  doctor: "Doctor",
  receptionist: "Receptionist",
  patient: "Patient",
};

const THEMES = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

function initialsOf(name) {
  if (!name) return "?";
  return name
    .replace(/^Dr\.?\s+/i, "")
    .split(/[\s.@_-]+/)
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

const noopSubscribe = () => () => {};

const itemClass =
  "flex w-full cursor-default items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-foreground outline-none data-[highlighted]:bg-accent max-md:min-h-11";

/** Crossfades to the new theme where the browser can; otherwise it just switches. */
function withCrossfade(change) {
  if (!document.startViewTransition) return change();
  // flushSync: the browser takes its "after" picture when this returns.
  const transition = document.startViewTransition(() => flushSync(change));
  transition.ready.catch(() => {}); // skipped (e.g. a quick second change): the theme is still set
}

function AccountMenuSkeleton({ compact }) {
  return (
    <div className={cn("flex items-center gap-2.5", compact ? "size-11 justify-center" : "min-h-11 px-2 py-1.5")}>
      <Skeleton className="size-8 shrink-0 rounded-full" />
      {!compact && (
        <span className="flex-1 space-y-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-2.5 w-16" />
        </span>
      )}
    </div>
  );
}

/**
 * The signed-in user's menu: who they are, change password, theme, sign out.
 * `name` may be a promise: layouts pass the pending lookup so the page never
 * waits for it, and a placeholder shows until it resolves.
 * `compact` renders only the avatar as the trigger (for the patient top bar);
 * otherwise the trigger is a full-width row for the sidebar footer.
 */
export function AccountMenu(props) {
  return (
    <Suspense fallback={<AccountMenuSkeleton compact={props.compact} />}>
      <AccountMenuContent {...props} />
    </Suspense>
  );
}

function AccountMenuContent({ name: nameOrPromise, role, compact = false, side = "top", align = "start" }) {
  const name = typeof nameOrPromise?.then === "function" ? use(nameOrPromise) : nameOrPromise;
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const { status: signOutStatus, signOut } = useSignOut();
  // The theme is only known in the browser: false during SSR and hydration,
  // true after, so the radio group doesn't cause a hydration mismatch.
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);

  const roleLabel = ROLE_LABELS[role] || role;

  return (
    <Menu.Root>
      <Menu.Trigger
        className={cn(
          "flex items-center gap-2.5 rounded-md text-left outline-none transition-colors hover:bg-accent data-[popup-open]:bg-accent focus-visible:ring-2 focus-visible:ring-ring",
          compact ? "size-11 justify-center" : "w-full min-h-11 px-2 py-1.5"
        )}
        aria-label={`Account menu for ${name || "user"}`}
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/12 text-xs font-semibold text-primary">
          {initialsOf(name)}
        </span>
        {!compact && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-foreground">{name || "User"}</span>
              <span className="block truncate text-xs text-muted-foreground">{roleLabel}</span>
            </span>
            <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </>
        )}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side={side} align={align} sideOffset={6} className="z-50">
          <Menu.Popup className="max-h-(--available-height) w-60 overflow-y-auto origin-[var(--transform-origin)] rounded-lg border bg-popover p-1 text-popover-foreground shadow-md outline-none transition-[opacity,scale] duration-(--motion-fast) ease-enter data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 motion-safe:data-[ending-style]:scale-95 motion-safe:data-[starting-style]:scale-95">
            {compact && (
              <div className="mb-1 border-b px-2.5 py-2">
                <p className="truncate text-sm font-medium">{name || "User"}</p>
                <p className="text-xs text-muted-foreground">{roleLabel}</p>
              </div>
            )}
            <Menu.Item onClick={() => confirmLeave(() => router.push("/account/password"))} className={itemClass}>
              <KeyRound className="size-4 text-muted-foreground" aria-hidden="true" />
              Change password
            </Menu.Item>

            <div className="my-1 border-t" role="separator" />
            <p className="px-2.5 pt-1.5 pb-1 text-xs text-muted-foreground">Theme</p>
            <Menu.RadioGroup value={mounted ? theme : undefined} onValueChange={(value) => withCrossfade(() => setTheme(value))}>
              {THEMES.map(({ value, label, icon: Icon }) => (
                <Menu.RadioItem key={value} value={value} closeOnClick={false} className={itemClass}>
                  <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
                  <span className="flex-1">{label}</span>
                  <Menu.RadioItemIndicator className="size-1.5 rounded-full bg-primary" />
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>

            <div className="my-1 border-t" role="separator" />
            <Menu.Item
              onClick={signOut}
              closeOnClick={false}
              className={cn(itemClass, "data-[highlighted]:bg-destructive/10 data-[highlighted]:text-destructive")}
            >
              {signOutStatus === "pending" ? (
                <Spinner className="text-muted-foreground" />
              ) : (
                <LogOut className="size-4 text-muted-foreground" aria-hidden="true" />
              )}
              {signOutStatus === "pending" ? "Signing out…" : "Sign out"}
            </Menu.Item>
            {signOutStatus === "failed" ? (
              <p role="alert" className="px-2.5 pt-1 pb-1.5 text-xs text-destructive">
                Couldn&apos;t sign out. Check your connection and try again.
              </p>
            ) : null}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
