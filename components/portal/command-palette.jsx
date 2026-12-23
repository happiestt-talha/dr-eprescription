"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Autocomplete } from "@base-ui/react/autocomplete";
import { ArrowRight, Search, Stethoscope, User, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Highlight, HighlightProvider } from "@/components/ui/highlight";
import { confirmLeave } from "@/components/ui/leave-guard";
import { Spinner } from "@/components/ui/spinner";
import { recentPatients, rememberPatient } from "@/lib/recent-patients";
import { matches } from "@/lib/search";

const DEBOUNCE_MS = 200;
const MIN_LENGTH = 2;
const NOTHING = { people: [], more: false, status: "idle" }; // status: idle | loading | failed | expired

/**
 * Quick search. `config` comes from the role's sidebar:
 * - `people`: { noun, label, href(id), listHref, shortcut?: { label, Icon, href(id) } }
 * - `actions`: [{ href, label, icon, keywords? }]
 * `links` are the sidebar's pages.
 */
export function CommandPalette({ open, onOpenChange, ...props }) {
  const inputRef = useRef(null);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Near the top, so a phone's keyboard doesn't cover the results. */}
      <DialogContent
        showCloseButton={false}
        initialFocus={inputRef}
        className="gap-0 overflow-hidden p-0 max-sm:inset-x-2 max-sm:top-[calc(0.5rem+var(--safe-top))] max-sm:bottom-auto max-sm:w-auto max-sm:rounded-xl max-sm:pb-0 sm:top-[12vh] sm:max-w-xl sm:translate-y-0 sm:p-0">
        <DialogTitle className="sr-only">Quick search</DialogTitle>
        {/* Mounted per opening, so it always starts empty. */}
        <PaletteBody inputRef={inputRef} onClose={() => onOpenChange(false)} {...props} />
      </DialogContent>
    </Dialog>
  );
}

function PaletteBody({ inputRef, onClose, links, config, userId, modKey }) {
  const { people: kind, actions } = config;
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [found, setFound] = useState(NOTHING);
  const [recent] = useState(() => (kind.shortcut ? recentPatients(userId) : []));
  const request = useRef({ timer: null, abort: null });

  function cancel() {
    clearTimeout(request.current.timer);
    request.current.abort?.abort();
  }
  useEffect(() => cancel, []);

  function find(text, delay = DEBOUNCE_MS) {
    cancel();
    const q = text.trim();
    if (q.length < MIN_LENGTH) return setFound(NOTHING);
    // Until the answer comes, keep only people who still match what's typed:
    // Enter must never open someone from an earlier search.
    setFound((f) => ({ people: f.people.filter((p) => matches(q, p.name, p.code, p.phone, p.about)), more: false, status: "loading" }));
    const abort = new AbortController();
    request.current.abort = abort;
    request.current.timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ q }),
          signal: abort.signal,
        });
        if (res.status === 403) return setFound({ ...NOTHING, status: "expired" });
        if (!res.ok) throw new Error(`Search failed (${res.status})`);
        const { people, more } = await res.json();
        if (!abort.signal.aborted) setFound({ people, more, status: "idle" });
      } catch {
        if (!abort.signal.aborted) setFound({ ...NOTHING, status: "failed" });
      }
    }, delay);
  }

  function go(href, person) {
    onClose();
    confirmLeave(() => {
      if (person && kind.shortcut) rememberPatient(userId, person);
      // A list that's already open keeps its own search box, so load it afresh.
      if (href.split("?")[0] === pathname && href.includes("?q=")) window.location.assign(href);
      else router.push(href);
    });
  }

  const typed = query.trim();
  const PersonIcon = kind.shortcut ? User : Stethoscope;
  const personItem = (p) => ({
    value: `person-${p.id}`,
    label: p.name,
    prefix: kind.shortcut ? "" : "Dr. ",
    detail: [p.code, p.phone, p.about].filter(Boolean).join(" · "),
    note: p.inactive ? "Inactive" : "",
    Icon: PersonIcon,
    href: kind.href(p.id),
    shortcut: kind.shortcut ? { ...kind.shortcut, href: kind.shortcut.href(p.id) } : null,
    person: p,
  });
  const linkItem = (l) => ({ value: l.href, label: l.label, Icon: l.icon, href: l.href });
  const fits = (l) => !typed || matches(typed, l.label, l.keywords);
  const personItems = (typed ? found.people : recent).map(personItem);
  if (typed && found.more) {
    personItems.push({ value: "all", label: `See all ${kind.noun} matching “${typed}”`, plain: true, Icon: ArrowRight, href: `${kind.listHref}?q=${encodeURIComponent(typed)}` });
  }
  const peopleGroup = { value: "people", label: typed ? kind.label : "Recent patients", items: personItems };
  const pageGroups = [
    { value: "pages", label: "Pages", items: links.filter(fits).map(linkItem) },
    { value: "actions", label: "Actions", items: actions.filter(fits).map(linkItem) },
  ];
  // While typing, people come last: they arrive late and mustn't push the
  // highlighted page away just as Enter is pressed.
  const groups = (typed ? [...pageGroups, peopleGroup] : [peopleGroup, ...pageGroups]).filter((g) => g.items.length);

  let message = null;
  if (typed && found.status === "failed") message = "The search didn't work. Please try again.";
  else if (typed && found.status === "expired") message = "Your sign-in has expired. Reload the page to sign in again.";
  else if (typed.length === 1 && !groups.length) message = "Type one more letter to search.";
  else if (typed && found.status === "idle" && !groups.length) message = `Nothing matches “${typed}”.`;

  return (
    <Autocomplete.Root
      inline
      open
      items={groups}
      mode="none"
      autoHighlight="always"
      keepHighlight
      value={query}
      onValueChange={(value, details) => {
        if (details.reason === "item-press") return; // choosing isn't typing
        setQuery(value);
        find(value);
      }}
      itemToStringValue={(item) => item?.label ?? ""}>
      <div className="flex items-center gap-2 border-b pr-1.5 pl-4">
        <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <Autocomplete.Input
          ref={inputRef}
          aria-label={`Search ${kind.noun}, pages and actions`}
          placeholder={`Search ${kind.noun}, pages and actions`}
          maxLength={100}
          autoComplete="off"
          spellCheck={false}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || !(e.ctrlKey || e.metaKey)) return;
            e.preventDefault();
            e.preventBaseUIHandler();
            // Read from the page, so it's always the row the person sees highlighted.
            const row = document.getElementById(e.currentTarget.getAttribute("aria-activedescendant") ?? "");
            const item = personItems.find((i) => i.value === row?.dataset.value);
            if (item?.shortcut) go(item.shortcut.href, item.person);
          }}
          // 16px on phones: iOS zooms into anything smaller.
          className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-sm"
        />
        {found.status === "loading" ? <Spinner label="Searching" className="text-muted-foreground" /> : null}
        <DialogClose render={<Button variant="ghost" size="icon" aria-label="Close" className="size-11 shrink-0 text-muted-foreground" />}>
          <X className="size-4" aria-hidden="true" />
        </DialogClose>
      </div>

      <HighlightProvider value={typed}>
        <Autocomplete.List className="max-h-[min(24rem,50dvh)] scroll-py-2 overflow-y-auto overscroll-contain p-2 empty:p-0">
          {(group) => (
            <Autocomplete.Group key={group.value} items={group.items} className="not-first:mt-2">
              <Autocomplete.GroupLabel className="px-2 py-1.5 text-xs font-medium text-muted-foreground">{group.label}</Autocomplete.GroupLabel>
              <Autocomplete.Collection>{(item) => <PaletteItem key={item.value} item={item} onGo={go} />}</Autocomplete.Collection>
            </Autocomplete.Group>
          )}
        </Autocomplete.List>
      </HighlightProvider>

      {/* Always present, so screen readers announce what appears in it. */}
      <div role="status" className="text-sm text-muted-foreground">
        {message ? (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-4">
            {message}
            {found.status === "failed" ? (
              <Button variant="outline" size="sm" className="h-9" onClick={() => find(query, 0)}>
                Try again
              </Button>
            ) : null}
          </p>
        ) : null}
      </div>

      <div aria-hidden="true" className="hidden items-center gap-4 border-t bg-muted/40 px-4 py-2 text-xs text-muted-foreground md:flex">
        <Hint keys="Enter">Open</Hint>
        {kind.shortcut ? <Hint keys={`${modKey} Enter`}>{kind.shortcut.label}</Hint> : null}
        <Hint keys="Esc">Close</Hint>
      </div>
    </Autocomplete.Root>
  );
}

function PaletteItem({ item, onGo }) {
  const { Icon, shortcut } = item;
  return (
    <Autocomplete.Item
      value={item}
      data-value={item.value}
      onClick={() => onGo(item.href, item.person)}
      className="group flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 text-sm outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground md:min-h-10">
      <Icon className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block truncate">
          {item.prefix}
          {item.plain ? item.label : <Highlight text={item.label} />}
        </span>
        {item.detail ? (
          <span className="block truncate text-xs text-muted-foreground">
            <Highlight text={item.detail} />
          </span>
        ) : null}
      </span>
      {item.note ? <span className="shrink-0 text-xs text-muted-foreground">{item.note}</span> : null}
      {shortcut ? (
        <Button
          tabIndex={-1}
          variant="outline"
          size="sm"
          aria-label={`${shortcut.label}: ${item.label}`}
          onClick={(e) => {
            e.stopPropagation(); // the row itself opens the patient
            onGo(shortcut.href, item.person);
          }}
          className="h-9 shrink-0 gap-1 text-xs md:h-7">
          <shortcut.Icon className="size-3.5" aria-hidden="true" />
          {shortcut.label}
        </Button>
      ) : null}
    </Autocomplete.Item>
  );
}

export function Kbd({ children }) {
  return <kbd className="rounded border bg-background px-1.5 py-0.5 font-sans text-[0.6875rem] leading-none text-muted-foreground">{children}</kbd>;
}

function Hint({ keys, children }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Kbd>{keys}</Kbd>
      {children}
    </span>
  );
}
